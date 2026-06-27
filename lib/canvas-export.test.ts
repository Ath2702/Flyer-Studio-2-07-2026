import { waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { BILLING_ENTITLEMENT_STORAGE_KEY } from "@/lib/billing/entitlements"
import {
  captureFlyerCanvas,
  exportFlyerAsJpg,
  exportFlyerAsPdf,
  exportFlyerAsPng,
  exportFlyerImage,
  exportFlyerPdf,
  shareFlyerToWhatsApp,
  warmExportImages,
  waitForCanvasImages,
} from "@/lib/canvas-export"

const mocks = vi.hoisted(() => ({
  toPng: vi.fn(),
  toJpeg: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  addImage: vi.fn(),
  save: vi.fn(),
  jsPDF: vi.fn(function MockJsPDF() {
    return {
      addImage: mocks.addImage,
      save: mocks.save,
    }
  }),
}))

vi.mock("html-to-image", () => ({
  toPng: mocks.toPng,
  toJpeg: mocks.toJpeg,
}))

vi.mock("jspdf", () => ({
  jsPDF: mocks.jsPDF,
}))

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}))

function addCanvas() {
  const node = document.createElement("div")
  node.id = "flyer-canvas"
  document.body.appendChild(node)
  return node
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

describe("canvas export", () => {
  beforeEach(() => {
    document.body.innerHTML = ""
    document.body.className = ""
    localStorage.clear()
    mocks.toPng.mockReset()
    mocks.toJpeg.mockReset()
    mocks.toastError.mockReset()
    mocks.toastSuccess.mockReset()
    mocks.addImage.mockReset()
    mocks.save.mockReset()
    mocks.jsPDF.mockClear()
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }))
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: { ready: Promise.resolve() },
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("waits for image decode readiness before export capture", async () => {
    const node = document.createElement("div")
    const image = document.createElement("img")
    const decode = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(image, "complete", { configurable: true, value: false })
    Object.defineProperty(image, "decode", { configurable: true, value: decode })
    node.appendChild(image)

    await waitForCanvasImages(node, 100)

    expect(decode).toHaveBeenCalled()
  })

  it("warms only safe export image classes and redacts skipped risky URLs", async () => {
    const loadedSrcs: string[] = []
    class MockImage {
      crossOrigin = ""
      decoding = ""
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      set src(value: string) {
        loadedSrcs.push(value)
        window.setTimeout(() => this.onload?.(), 0)
      }
    }
    vi.stubGlobal("Image", MockImage)

    const report = await warmExportImages(
      [
        "/templates/hero/weekend-big-deals.png",
        "data:image/png;base64,AAAA",
        "https://example-cdn.test/product.png",
        "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/sign/store-uploads/user-1/logo.png?token=secret",
      ],
      { timeoutMs: 50, concurrency: 2 }
    )

    expect(loadedSrcs).toEqual(["/templates/hero/weekend-big-deals.png"])
    expect(report.loaded).toBe(2)
    expect(report.attempted).toBe(1)
    expect(report.skippedImages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ risk: "external" }),
        expect.objectContaining({ risk: "private_or_unknown" }),
      ])
    )
    expect(JSON.stringify(report.skippedImages)).not.toContain("user-1")
    expect(JSON.stringify(report.skippedImages)).not.toContain("secret")
  })

  it("continues export when image warmup cannot load a safe image", async () => {
    const canvas = addCanvas()
    const image = document.createElement("img")
    image.src = "/templates/hero/weekend-big-deals.png"
    Object.defineProperty(image, "complete", { configurable: true, value: true })
    Object.defineProperty(image, "decode", { configurable: true, value: vi.fn().mockResolvedValue(undefined) })
    canvas.appendChild(image)
    class FailingImage {
      crossOrigin = ""
      decoding = ""
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      set src(_value: string) {
        window.setTimeout(() => this.onerror?.(), 0)
      }
    }
    vi.stubGlobal("Image", FailingImage)
    mocks.toPng.mockResolvedValue("data:image/png;base64,exported")

    await expect(captureFlyerCanvas("png")).resolves.toBe("data:image/png;base64,exported")

    expect(mocks.toPng).toHaveBeenCalled()
  })

  it("passes a real placeholder so broken embedded images do not abort export", async () => {
    addCanvas()
    mocks.toPng.mockResolvedValue("data:image/png;base64,exported")

    await captureFlyerCanvas("png")

    expect(mocks.toPng).toHaveBeenCalledWith(expect.any(HTMLElement), expect.objectContaining({
      imagePlaceholder: expect.stringMatching(/^data:image\//),
      onImageErrorHandler: expect.any(Function),
    }))
  })

  it("inlines the marked hero image as a data URL before html-to-image captures it", async () => {
    const canvas = addCanvas()
    const hero = document.createElement("img")
    hero.dataset.exportInline = "true"
    hero.setAttribute("src", "/templates/hero/weekend-big-deals.png")
    Object.defineProperty(hero, "complete", { configurable: true, value: true })
    Object.defineProperty(hero, "decode", { configurable: true, value: vi.fn().mockResolvedValue(undefined) })
    canvas.appendChild(hero)
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }), {
        headers: { "Content-Type": "image/png" },
        status: 200,
      }))
    )
    mocks.toPng.mockImplementation(async (node: HTMLElement) => {
      const capturedHero = node.querySelector<HTMLImageElement>('img[data-export-inline="true"]')
      expect(capturedHero?.getAttribute("src")).toMatch(/^data:image\/png;base64,/)
      return "data:image/png;base64,exported"
    })

    await expect(captureFlyerCanvas("png")).resolves.toBe("data:image/png;base64,exported")

    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/templates/hero/weekend-big-deals.png"), expect.any(Object))
    expect(hero.getAttribute("src")).toBe("/templates/hero/weekend-big-deals.png")
  })

  it("uses the export proxy when inlining a public remote hero image", async () => {
    const canvas = addCanvas()
    const hero = document.createElement("img")
    const remoteUrl = "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/public/header-images/weekend-big-deals.png"
    hero.dataset.exportInline = "true"
    hero.setAttribute("src", remoteUrl)
    Object.defineProperty(hero, "complete", { configurable: true, value: true })
    Object.defineProperty(hero, "decode", { configurable: true, value: vi.fn().mockResolvedValue(undefined) })
    canvas.appendChild(hero)
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new Blob([new Uint8Array([4, 5, 6])], { type: "image/png" }), {
        headers: { "Content-Type": "image/png" },
        status: 200,
      }))
    )
    mocks.toPng.mockResolvedValue("data:image/png;base64,exported")

    await captureFlyerCanvas("png")

    expect(fetch).toHaveBeenCalledWith(
      `/api/export/image-proxy?url=${encodeURIComponent(remoteUrl)}`,
      expect.any(Object)
    )
  })

  it("uses the export proxy when inlining an allowed external fallback hero", async () => {
    const canvas = addCanvas()
    const hero = document.createElement("img")
    const remoteUrl = "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=640"
    hero.dataset.exportInline = "true"
    hero.setAttribute("src", remoteUrl)
    Object.defineProperty(hero, "complete", { configurable: true, value: true })
    Object.defineProperty(hero, "decode", { configurable: true, value: vi.fn().mockResolvedValue(undefined) })
    canvas.appendChild(hero)
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new Blob([new Uint8Array([7, 8, 9])], { type: "image/jpeg" }), {
        headers: { "Content-Type": "image/jpeg" },
        status: 200,
      }))
    )
    mocks.toPng.mockResolvedValue("data:image/png;base64,exported")

    await captureFlyerCanvas("png")

    expect(fetch).toHaveBeenCalledWith(
      `/api/export/image-proxy?url=${encodeURIComponent(remoteUrl)}`,
      expect.any(Object)
    )
  })

  it("restores the previous export-rendering state after capture failure", async () => {
    addCanvas()
    document.body.classList.add("export-rendering")
    mocks.toPng.mockRejectedValue(new Error("capture failed"))

    const result = await captureFlyerCanvas("png")

    expect(result).toBeNull()
    expect(document.body).toHaveClass("export-rendering")
    expect(mocks.toastError).toHaveBeenCalledWith("Export failed because some images could not load. Please retry.")
  })

  it("shows a clean preparing overlay during PNG capture and removes it after cleanup", async () => {
    addCanvas()
    localStorage.setItem(BILLING_ENTITLEMENT_STORAGE_KEY, JSON.stringify({ plan: "growth", clean_exports_used: 0, watermarked_exports_used: 0 }))
    const pending = deferred<string>()
    mocks.toPng.mockReturnValue(pending.promise)

    const capture = captureFlyerCanvas("png")

    await waitFor(() => expect(mocks.toPng).toHaveBeenCalled())
    const overlay = document.querySelector('[data-testid="export-preparing-overlay"]')
    expect(overlay).toHaveTextContent("Preparing PNG...")
    expect(document.body).toHaveClass("export-rendering")
    expect(document.body).not.toHaveClass("flyer-previewing")

    pending.resolve("data:image/png;base64,abc")
    await expect(capture).resolves.toBe("data:image/png;base64,abc")
    expect(document.querySelector('[data-testid="export-preparing-overlay"]')).not.toBeInTheDocument()
    expect(document.body).not.toHaveClass("export-rendering")
  })

  it("exports the edited AI flyer DOM colors instead of rebuilding palette defaults", async () => {
    const canvas = addCanvas()
    canvas.dataset.templateSlug = "ai-lab-generated"
    localStorage.setItem(BILLING_ENTITLEMENT_STORAGE_KEY, JSON.stringify({ plan: "growth", clean_exports_used: 0, watermarked_exports_used: 0 }))

    const grid = document.createElement("section")
    grid.dataset.testid = "zone-grid"
    grid.style.backgroundColor = "#ECFDF5"
    grid.style.borderColor = "#F9A8D4"

    const card = document.createElement("article")
    card.dataset.testid = "product-card"
    card.style.backgroundColor = "#FEFCE8"

    const priceBadge = document.createElement("span")
    priceBadge.dataset.testid = "product-price"
    priceBadge.style.backgroundColor = "#2563EB"

    const footer = document.createElement("footer")
    footer.dataset.testid = "zone-footer"
    footer.style.backgroundColor = "#134E4A"

    card.appendChild(priceBadge)
    grid.appendChild(card)
    canvas.append(grid, footer)

    mocks.toPng.mockImplementation(async (node: HTMLElement) => {
      expect(node).toBe(canvas)
      expect(node.querySelector('[data-testid="zone-grid"]')).toHaveStyle({ backgroundColor: "#ECFDF5" })
      expect(node.querySelector('[data-testid="product-card"]')).toHaveStyle({ backgroundColor: "#FEFCE8" })
      expect(node.querySelector('[data-testid="product-price"]')).toHaveStyle({ backgroundColor: "#2563EB" })
      expect(node.querySelector('[data-testid="zone-footer"]')).toHaveStyle({ backgroundColor: "#134E4A" })
      return "data:image/png;base64,edited-ai-colors"
    })

    await expect(captureFlyerCanvas("png")).resolves.toBe("data:image/png;base64,edited-ai-colors")
  })

  it("uses clean preparing copy for JPG, PDF, and WhatsApp share exports", async () => {
    addCanvas()
    localStorage.setItem(BILLING_ENTITLEMENT_STORAGE_KEY, JSON.stringify({ plan: "growth", clean_exports_used: 0, watermarked_exports_used: 0 }))
    const pendingJpg = deferred<string>()
    const pendingPdf = deferred<string>()
    const pendingShare = deferred<string>()
    mocks.toJpeg.mockReturnValueOnce(pendingJpg.promise).mockReturnValueOnce(pendingShare.promise)
    mocks.toPng.mockReturnValue(pendingPdf.promise)

    const jpgExport = exportFlyerAsJpg({ filename: "weekend-big-deals-en.jpg" })
    await waitFor(() => expect(document.querySelector('[data-testid="export-preparing-overlay"]')).toHaveTextContent("Preparing JPG..."))
    pendingJpg.resolve("data:image/jpeg;base64,abc")
    await jpgExport

    const pdfExport = exportFlyerAsPdf({ filename: "weekend-big-deals-en.pdf", paperSize: "A4" })
    await waitFor(() => expect(document.querySelector('[data-testid="export-preparing-overlay"]')).toHaveTextContent("Preparing PDF..."))
    pendingPdf.resolve("data:image/png;base64,abc")
    await pdfExport

    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => false })
    const shareExport = shareFlyerToWhatsApp({ filename: "weekend-big-deals-en.jpg", title: "Weekend Big Deals" })
    await waitFor(() => expect(document.querySelector('[data-testid="export-preparing-overlay"]')).toHaveTextContent("Preparing WhatsApp share..."))
    pendingShare.resolve("data:image/jpeg;base64,c2hhcmU=")
    await shareExport
  })

  it("downloads PNG exports with the clean filename supplied by the caller", async () => {
    addCanvas()
    localStorage.setItem(BILLING_ENTITLEMENT_STORAGE_KEY, JSON.stringify({ plan: "growth", clean_exports_used: 0, watermarked_exports_used: 0 }))
    mocks.toPng.mockResolvedValue("data:image/png;base64,abc")
    const click = vi.fn()
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      const element = document.createElementNS("http://www.w3.org/1999/xhtml", tagName) as HTMLElement
      if (tagName === "a") {
        Object.defineProperty(element, "click", { configurable: true, value: click })
      }
      return element
    })

    await exportFlyerImage({ format: "png", filename: "weekend-big-deals-en.png" })

    const anchor = click.mock.instances[0] as HTMLAnchorElement
    expect(anchor.download).toBe("weekend-big-deals-en.png")
    expect(anchor.href).toBe("data:image/png;base64,abc")
  })

  it("creates a PDF at the selected paper size and filename", async () => {
    addCanvas()
    localStorage.setItem(BILLING_ENTITLEMENT_STORAGE_KEY, JSON.stringify({ plan: "growth", clean_exports_used: 0, watermarked_exports_used: 0 }))
    mocks.toPng.mockResolvedValue("data:image/png;base64,abc")

    await exportFlyerPdf({ filename: "weekend-big-deals-en.pdf", paperSize: "A4" })

    expect(mocks.addImage).toHaveBeenCalledWith("data:image/png;base64,abc", "PNG", 0, 0, 794, 1123)
    expect(mocks.save).toHaveBeenCalledWith("weekend-big-deals-en.pdf")
  })

  it("shows a readable error when PDF generation fails", async () => {
    addCanvas()
    localStorage.setItem(BILLING_ENTITLEMENT_STORAGE_KEY, JSON.stringify({ plan: "growth", clean_exports_used: 0, watermarked_exports_used: 0 }))
    mocks.toPng.mockResolvedValue("data:image/png;base64,abc")
    mocks.addImage.mockImplementation(() => {
      throw new Error("pdf failed")
    })

    await exportFlyerPdf({ filename: "weekend-big-deals-en.pdf", paperSize: "A4" })

    expect(mocks.toastError).toHaveBeenCalledWith(expect.stringContaining("Could not export PDF"))
    expect(document.body).not.toHaveClass("export-rendering")
  })

  it("allows clean exports on Starter plan", async () => {
    addCanvas()
    mocks.toPng.mockResolvedValue("data:image/png;base64,clean")

    const result = await captureFlyerCanvas("png")

    expect(result).toBe("data:image/png;base64,clean")
    expect(mocks.toPng).toHaveBeenCalled()
  })

  it("captures and counts a Starter clean export", async () => {
    addCanvas()
    mocks.toPng.mockResolvedValue("data:image/png;base64,clean")

    const result = await captureFlyerCanvas("png")

    expect(result).toBe("data:image/png;base64,clean")
    expect(JSON.parse(localStorage.getItem(BILLING_ENTITLEMENT_STORAGE_KEY) ?? "{}")).toMatchObject({
      plan: "starter",
      clean_exports_used: 1,
    })
  })

  it("allows repeated Starter PNG, JPG, and PDF exports", async () => {
    addCanvas()
    localStorage.setItem(BILLING_ENTITLEMENT_STORAGE_KEY, JSON.stringify({ plan: "starter", clean_exports_used: 12, watermarked_exports_used: 0 }))
    mocks.toPng.mockResolvedValue("data:image/png;base64,clean")
    mocks.toJpeg.mockResolvedValue("data:image/jpeg;base64,clean")

    await exportFlyerAsPng({ filename: "weekend-big-deals-en.png" })
    await exportFlyerAsJpg({ filename: "weekend-big-deals-en.jpg" })
    await exportFlyerAsPdf({ filename: "weekend-big-deals-en.pdf", paperSize: "A4" })

    expect(mocks.toPng).toHaveBeenCalled()
    expect(mocks.toJpeg).toHaveBeenCalledWith(expect.any(HTMLElement), expect.objectContaining({ quality: 0.92, backgroundColor: "#ffffff" }))
    expect(mocks.save).toHaveBeenCalledWith("weekend-big-deals-en.pdf")
    expect(JSON.parse(localStorage.getItem(BILLING_ENTITLEMENT_STORAGE_KEY) ?? "{}")).toMatchObject({
      plan: "starter",
      clean_exports_used: 15,
    })
  })

  it("shares Starter WhatsApp output as a watermarked file or downloads fallback", async () => {
    addCanvas()
    mocks.toJpeg.mockResolvedValue("data:image/jpeg;base64,c2hhcmU=")
    const share = vi.fn().mockRejectedValue(new Error("share unavailable"))
    Object.defineProperty(navigator, "share", { configurable: true, value: share })
    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => false })
    const click = vi.fn()
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      const element = document.createElementNS("http://www.w3.org/1999/xhtml", tagName) as HTMLElement
      if (tagName === "a") {
        Object.defineProperty(element, "click", { configurable: true, value: click })
      }
      return element
    })

    await shareFlyerToWhatsApp({ filename: "weekend-big-deals-en.jpg", title: "Weekend Big Deals" })

    expect(mocks.toJpeg).toHaveBeenCalled()
    expect(click).toHaveBeenCalled()
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Image downloaded. You can now share it on WhatsApp.")
  })

  it("falls back to watermarked export when Growth clean exports are used", async () => {
    addCanvas()
    localStorage.setItem(BILLING_ENTITLEMENT_STORAGE_KEY, JSON.stringify({ plan: "growth", clean_exports_used: 10, watermarked_exports_used: 0 }))
    mocks.toPng.mockResolvedValue("data:image/png;base64,watermarked")

    const result = await captureFlyerCanvas("png")

    expect(result).toBe("data:image/png;base64,watermarked")
    expect(mocks.toPng).toHaveBeenCalled()
    expect(JSON.parse(localStorage.getItem(BILLING_ENTITLEMENT_STORAGE_KEY) ?? "{}")).toMatchObject({
      clean_exports_used: 10,
      watermarked_exports_used: 1,
    })
  })
})
