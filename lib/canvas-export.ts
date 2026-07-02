"use client"

import { toast } from "sonner"

import {
  CLEAN_EXPORT_STARTER_MESSAGE,
  GROWTH_CLEAN_LIMIT_MESSAGE,
  getEntitlements,
  incrementExportUsage,
  readLocalEntitlementState,
  type ExportUsageKind,
} from "@/lib/billing/entitlements"
import {
  buildExportImagePreflightReport,
  classifyExportImageUrl,
  collectExportImageUrlsFromElement,
  redactExportImageUrl,
  type ExportImageClassification,
  type ExportImageRisk,
} from "@/lib/export/export-image-preflight"
import { getPaperDimensions } from "@/lib/flyer"
import type { PaperSize } from "@/lib/types"

type WatermarkMode = "auto" | "clean" | "server-clean" | "server-watermark"
type ExportImageFormat = "png" | "jpg"
export type ExportPreparingKind = ExportImageFormat | "pdf" | "share"

type ExportUsageResolution = {
  usageKind: ExportUsageKind
  forceWatermark: boolean
}

type ExportModeState = {
  wasExportRendering: boolean
  injectedWatermark?: HTMLElement
  overlay?: HTMLElement
}

type InlinedExportImage = {
  image: HTMLImageElement
  originalCrossOrigin: string | null
  originalSrc: string | null
  originalSrcset: string | null
}

type InlinedExportImagesState = {
  images: InlinedExportImage[]
}

export type ExportImageWarmupReport = {
  total: number
  attempted: number
  loaded: number
  failed: number
  timedOut: number
  skipped: number
  skippedImages: Array<{ redactedUrl: string; risk: ExportImageRisk; reason: string }>
  failedImages: Array<{ redactedUrl: string; status: "failed" | "timeout" }>
}

const EXPORT_TRANSPARENT_IMAGE_PLACEHOLDER = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="
const EXPORT_WATERMARK_TEXT = "CREATED WITH FLYER STUDIO"
const EXPORT_PREPARING_OVERLAY_ID = "shelfsnap-export-preparing-overlay"

export function exportPreparingMessage(kind: ExportPreparingKind) {
  if (kind === "share") return "Preparing WhatsApp share..."
  return `Preparing ${kind.toUpperCase()}...`
}

function waitWithTimeout<T>(promise: Promise<T>, timeoutMs: number) {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => {
      window.setTimeout(() => resolve(undefined as T), timeoutMs)
    }),
  ])
}

async function waitForFonts(timeoutMs = 3000) {
  const fonts = document.fonts
  if (!fonts?.ready) return
  await waitWithTimeout(fonts.ready, timeoutMs)
}

function encodeBytesAsBase64(bytes: Uint8Array) {
  let binary = ""
  const chunkSize = 0x8000
  for (let index = 0; index < bytes.length; index += chunkSize) {
    const chunk = bytes.subarray(index, index + chunkSize)
    for (let byteIndex = 0; byteIndex < chunk.length; byteIndex += 1) {
      binary += String.fromCharCode(chunk[byteIndex])
    }
  }
  return window.btoa(binary)
}

async function fetchImageAsDataUrl(url: string) {
  const response = await fetch(url, { cache: "force-cache", credentials: "same-origin" })
  if (!response.ok) {
    throw new Error(`Image fetch failed with ${response.status}`)
  }

  const blob = await response.blob()
  const contentType = blob.type || response.headers.get("Content-Type")?.split(";")[0] || "image/png"
  if (!contentType.toLowerCase().startsWith("image/")) {
    throw new Error(`Export proxy returned non-image content: ${contentType}`)
  }

  const bytes = new Uint8Array(await blob.arrayBuffer())
  return `data:${contentType};base64,${encodeBytesAsBase64(bytes)}`
}

function exportInlineFetchUrl(url: string) {
  const classification = classifyExportImageUrl(url)
  if (classification.risk === "data_url" || classification.risk === "missing") return null
  if (classification.flags.includes("external")) {
    return `/api/export/image-proxy?url=${encodeURIComponent(classification.normalizedUrl)}`
  }
  return classification.normalizedUrl
}

async function inlineExportImagesForCapture(node: HTMLElement): Promise<InlinedExportImagesState | undefined> {
  const images = Array.from(node.querySelectorAll<HTMLImageElement>('img[data-export-inline="true"]'))
  if (images.length === 0) return undefined

  const inlinedImages: InlinedExportImage[] = []
  for (const image of images) {
    // Prefer data-export-src: the editor may display a smaller/resized image for
    // speed (e.g. the hero), but export must use the full-resolution original for
    // print quality. Falls back to the displayed src for images without it.
    const sourceUrl =
      image.getAttribute("data-export-src") || image.currentSrc || image.src || image.getAttribute("src") || ""
    const fetchUrl = exportInlineFetchUrl(sourceUrl)
    if (!fetchUrl) continue

    try {
      const dataUrl = await fetchImageAsDataUrl(fetchUrl)
      inlinedImages.push({
        image,
        originalCrossOrigin: image.getAttribute("crossorigin"),
        originalSrc: image.getAttribute("src"),
        originalSrcset: image.getAttribute("srcset"),
      })
      image.removeAttribute("srcset")
      image.removeAttribute("crossorigin")
      image.src = dataUrl
    } catch (error) {
      if (process.env.NODE_ENV !== "production") {
        console.warn("Flyer export could not inline image; capture will try the original URL.", {
          url: redactExportImageUrl(sourceUrl),
          error,
        })
      }
    }
  }

  return inlinedImages.length ? { images: inlinedImages } : undefined
}

function restoreInlinedExportImages(state: InlinedExportImagesState | undefined) {
  for (const item of state?.images ?? []) {
    if (item.originalSrcset === null) item.image.removeAttribute("srcset")
    else item.image.setAttribute("srcset", item.originalSrcset)

    if (item.originalCrossOrigin === null) item.image.removeAttribute("crossorigin")
    else item.image.setAttribute("crossorigin", item.originalCrossOrigin)

    if (item.originalSrc === null) item.image.removeAttribute("src")
    else item.image.setAttribute("src", item.originalSrc)
  }
}

export async function waitForCanvasImages(node: HTMLElement, timeoutMs = 5000) {
  const images = Array.from(node.querySelectorAll("img"))
  await Promise.all(
    images.map((image) => {
      const waitForLoad = image.complete
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            image.addEventListener("load", () => resolve(), { once: true })
            image.addEventListener("error", () => resolve(), { once: true })
          })

      const waitForDecode = typeof image.decode === "function"
        ? image.decode().catch(() => undefined)
        : waitForLoad

      return waitWithTimeout(Promise.all([waitForLoad, waitForDecode]).then(() => undefined), timeoutMs)
    })
  )
}

function isWarmableExportImage(image: ExportImageClassification) {
  return image.risk === "public_safe" || image.risk === "same_origin" || image.risk === "data_url"
}

function warmNetworkImage(url: string, timeoutMs: number): Promise<"loaded" | "failed" | "timeout"> {
  return new Promise((resolve) => {
    let settled = false
    const finish = (status: "loaded" | "failed" | "timeout") => {
      if (settled) return
      settled = true
      window.clearTimeout(timeoutId)
      resolve(status)
    }

    const timeoutId = window.setTimeout(() => finish("timeout"), timeoutMs)
    const image = new Image()
    image.crossOrigin = "anonymous"
    image.decoding = "async"
    image.onload = () => finish("loaded")
    image.onerror = () => finish("failed")
    image.src = url
  })
}

export async function warmExportImages(
  urls: Array<string | null | undefined>,
  options: { timeoutMs?: number; concurrency?: number } = {}
): Promise<ExportImageWarmupReport> {
  const timeoutMs = Math.max(100, options.timeoutMs ?? 1200)
  const concurrency = Math.max(1, Math.min(options.concurrency ?? 4, 8))
  const report = buildExportImagePreflightReport(urls)
  const skippedImages = report.images
    .filter((image) => !isWarmableExportImage(image))
    .map((image) => ({ redactedUrl: redactExportImageUrl(image.normalizedUrl), risk: image.risk, reason: image.reason }))
  const dataUrls = report.images.filter((image) => image.risk === "data_url")
  const networkImages = report.images.filter((image) => isWarmableExportImage(image) && image.risk !== "data_url")

  if (typeof window === "undefined" || typeof Image === "undefined") {
    return {
      total: report.total,
      attempted: 0,
      loaded: dataUrls.length,
      failed: 0,
      timedOut: 0,
      skipped: skippedImages.length + networkImages.length,
      skippedImages: [
        ...skippedImages,
        ...networkImages.map((image) => ({
          redactedUrl: redactExportImageUrl(image.normalizedUrl),
          risk: image.risk,
          reason: "Image warming is unavailable outside the browser.",
        })),
      ],
      failedImages: [],
    }
  }

  let loaded = dataUrls.length
  let failed = 0
  let timedOut = 0
  const failedImages: ExportImageWarmupReport["failedImages"] = []
  let cursor = 0

  async function worker() {
    while (cursor < networkImages.length) {
      const image = networkImages[cursor]
      cursor += 1
      const status = await warmNetworkImage(image.normalizedUrl, timeoutMs)
      if (status === "loaded") {
        loaded += 1
      } else if (status === "timeout") {
        timedOut += 1
        failedImages.push({ redactedUrl: redactExportImageUrl(image.normalizedUrl), status })
      } else {
        failed += 1
        failedImages.push({ redactedUrl: redactExportImageUrl(image.normalizedUrl), status })
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, networkImages.length) }, () => worker()))

  return {
    total: report.total,
    attempted: networkImages.length,
    loaded,
    failed,
    timedOut,
    skipped: skippedImages.length,
    skippedImages,
    failedImages,
  }
}

function resolveExportUsage(format: ExportImageFormat, watermarkMode: WatermarkMode): ExportUsageResolution | null {
  if (watermarkMode === "server-clean") return { usageKind: "clean", forceWatermark: false }
  if (watermarkMode === "server-watermark") return { usageKind: "watermarked", forceWatermark: true }

  const entitlements = getEntitlements(readLocalEntitlementState())
  const canExportClean = format === "png" ? entitlements.can_export_clean_png : entitlements.can_export_clean_png

  if (watermarkMode === "clean") {
    if (canExportClean) return { usageKind: "clean", forceWatermark: false }

    toast.error(entitlements.plan === "starter" ? CLEAN_EXPORT_STARTER_MESSAGE : entitlements.export_limit_message ?? GROWTH_CLEAN_LIMIT_MESSAGE)
    return null
  }

  if (entitlements.watermark_required_on_export) {
    if (entitlements.can_export_watermarked) return { usageKind: "watermarked", forceWatermark: true }

    toast.error(entitlements.export_limit_message ?? "Free exports include a Flyer Studio watermark.")
    return null
  }

  if (canExportClean) return { usageKind: "clean", forceWatermark: false }

  if (entitlements.can_export_watermarked) return { usageKind: "watermarked", forceWatermark: true }

  toast.error(entitlements.export_limit_message ?? GROWTH_CLEAN_LIMIT_MESSAGE)
  return null
}

function createExportWatermark() {
  const watermark = document.createElement("div")
  watermark.dataset.testid = "flyer-watermark"
  watermark.setAttribute("aria-hidden", "true")
  Object.assign(watermark.style, {
    pointerEvents: "none",
    position: "absolute",
    inset: "0",
    zIndex: "45",
    userSelect: "none",
    overflow: "hidden",
  })

  const pattern = document.createElement("div")
  Object.assign(pattern.style, {
    position: "absolute",
    left: "50%",
    top: "50%",
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(360px, 1fr))",
    gridAutoRows: "170px",
    width: "170%",
    minHeight: "142%",
    transform: "translate(-50%, -50%) rotate(-26deg)",
    columnGap: "54px",
    rowGap: "30px",
  })

  for (let index = 0; index < 30; index += 1) {
    const text = document.createElement("span")
    text.textContent = EXPORT_WATERMARK_TEXT
    Object.assign(text.style, {
      color: "rgba(45, 51, 64, 0.24)",
      fontSize: "26px",
      fontWeight: "900",
      letterSpacing: "0.11em",
      lineHeight: "1.1",
      textAlign: "center",
      textTransform: "uppercase",
      whiteSpace: "nowrap",
      textShadow: "0 1px 0 rgba(255, 255, 255, 0.72), 0 -1px 0 rgba(255, 255, 255, 0.5)",
      WebkitTextStroke: "0.35px rgba(255, 255, 255, 0.45)",
    })
    pattern.appendChild(text)
  }

  watermark.appendChild(pattern)
  return watermark
}

function showExportPreparingOverlay(message: string) {
  const existing = document.getElementById(EXPORT_PREPARING_OVERLAY_ID)
  if (existing) {
    const label = existing.querySelector<HTMLElement>("[data-export-preparing-label]")
    if (label) label.textContent = message
    return existing
  }

  const overlay = document.createElement("div")
  overlay.id = EXPORT_PREPARING_OVERLAY_ID
  overlay.dataset.testid = "export-preparing-overlay"
  overlay.setAttribute("role", "status")
  overlay.setAttribute("aria-live", "polite")
  Object.assign(overlay.style, {
    position: "fixed",
    inset: "0",
    zIndex: "2147483647",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(248, 250, 252, 0.94)",
    color: "#18181b",
    pointerEvents: "auto",
  })

  const panel = document.createElement("div")
  Object.assign(panel.style, {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    border: "1px solid rgba(237, 22, 72, 0.18)",
    borderRadius: "12px",
    background: "#ffffff",
    boxShadow: "0 24px 70px rgba(15, 23, 42, 0.18)",
    padding: "14px 18px",
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    fontSize: "15px",
    fontWeight: "800",
  })

  const spinner = document.createElement("span")
  spinner.setAttribute("aria-hidden", "true")
  Object.assign(spinner.style, {
    width: "18px",
    height: "18px",
    borderRadius: "9999px",
    border: "3px solid rgba(237, 22, 72, 0.18)",
    borderTopColor: "#ED1648",
    animation: "spin 850ms linear infinite",
  })

  const label = document.createElement("span")
  label.dataset.exportPreparingLabel = "true"
  label.textContent = message

  panel.append(spinner, label)
  overlay.appendChild(panel)
  document.body.appendChild(overlay)
  return overlay
}

export function prepareExportMode(options: { forceWatermark?: boolean; preparingKind?: ExportPreparingKind; preparingMessage?: string; showOverlay?: boolean } = {}): ExportModeState {
  const wasExportRendering = document.body.classList.contains("export-rendering")
  const overlay = options.showOverlay === false
    ? undefined
    : showExportPreparingOverlay(options.preparingMessage ?? exportPreparingMessage(options.preparingKind ?? "png"))
  document.body.classList.add("export-rendering")

  let injectedWatermark: HTMLElement | undefined
  if (options.forceWatermark && !document.querySelector('[data-testid="flyer-watermark"]')) {
    const grid = document.querySelector<HTMLElement>('[data-testid="zone-grid"]')
    if (grid) {
      injectedWatermark = createExportWatermark()
      grid.appendChild(injectedWatermark)
    }
  }

  return { wasExportRendering, injectedWatermark, overlay }
}

export function cleanupExportMode(state: ExportModeState) {
  state.injectedWatermark?.remove()
  state.overlay?.remove()
  document.body.classList.toggle("export-rendering", state.wasExportRendering)
}

function warnForExportImageRisks(node: HTMLElement) {
  if (process.env.NODE_ENV === "production") return

  try {
    const report = buildExportImagePreflightReport(collectExportImageUrlsFromElement(node))
    if (!report.hasRisk) return

    console.warn("Flyer export image preflight found URLs that may affect export reliability.", {
      counts: report.counts,
      risky: report.risky.slice(0, 6).map((image) => ({
        url: redactExportImageUrl(image.normalizedUrl),
        risk: image.risk,
        flags: image.flags,
        reason: image.reason,
      })),
    })
  } catch (error) {
    console.warn("Flyer export image preflight could not inspect image URLs.", error)
  }
}

function warnForExportImageWarmup(report: ExportImageWarmupReport) {
  if (process.env.NODE_ENV === "production") return
  if (report.failed === 0 && report.timedOut === 0) return

  console.warn("Flyer export image warmup could not pre-load every safe image; export will continue.", {
    attempted: report.attempted,
    loaded: report.loaded,
    failed: report.failed,
    timedOut: report.timedOut,
    failedImages: report.failedImages.slice(0, 6),
  })
}

export async function captureFlyerCanvas(
  format: ExportImageFormat,
  pixelRatio = 3,
  options: { watermarkMode?: WatermarkMode; countUsage?: boolean; preparingKind?: ExportPreparingKind } = {}
) {
  const node = document.getElementById("flyer-canvas")
  if (!node) {
    toast.error("Could not find the flyer canvas. Reload and try again.")
    return null
  }

  const usage = resolveExportUsage(format, options.watermarkMode ?? "auto")
  if (!usage) return null

  const exportMode = prepareExportMode({ forceWatermark: usage.forceWatermark, preparingKind: options.preparingKind ?? format })
  let inlinedImages: InlinedExportImagesState | undefined

  try {
    warnForExportImageRisks(node)
    const warmup = await warmExportImages(collectExportImageUrlsFromElement(node))
    warnForExportImageWarmup(warmup)
    inlinedImages = await inlineExportImagesForCapture(node)
    await waitForFonts()
    await waitForCanvasImages(node)
    await new Promise((resolve) => setTimeout(resolve, 100))
    const { toJpeg, toPng } = await import("html-to-image")
    const captureOptions = {
      pixelRatio,
      cacheBust: true,
      imagePlaceholder: EXPORT_TRANSPARENT_IMAGE_PLACEHOLDER,
      onImageErrorHandler: () => undefined,
    }
    const dataUrl = format === "png"
      ? await toPng(node, captureOptions)
      : await toJpeg(node, { ...captureOptions, quality: 0.92, backgroundColor: "#ffffff" })
    if (options.countUsage !== false) {
      incrementExportUsage(usage.usageKind)
    }
    return dataUrl
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.error("Flyer export failed", error)
    }
    toast.error("Export failed because some images could not load. Please retry.")
    return null
  } finally {
    restoreInlinedExportImages(inlinedImages)
    cleanupExportMode(exportMode)
  }
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const anchor = document.createElement("a")
  anchor.href = dataUrl
  anchor.download = filename
  anchor.click()
}

export async function exportFlyerImage({
  format,
  filename,
  pixelRatio = 3,
  watermarkMode = "auto",
  countUsage = true,
}: {
  format: "png" | "jpg"
  filename: string
  pixelRatio?: number
  watermarkMode?: WatermarkMode
  countUsage?: boolean
}) {
  const dataUrl = await captureFlyerCanvas(format, pixelRatio, { preparingKind: format, watermarkMode, countUsage })
  if (!dataUrl) return false
  downloadDataUrl(dataUrl, filename)
  return true
}

export async function exportFlyerAsPng({ filename, pixelRatio = 3, watermarkMode = "auto", countUsage = true }: { filename: string; pixelRatio?: number; watermarkMode?: WatermarkMode; countUsage?: boolean }) {
  return exportFlyerImage({ format: "png", filename, pixelRatio, watermarkMode, countUsage })
}

export async function exportFlyerAsJpg({ filename, pixelRatio = 3, watermarkMode = "auto", countUsage = true }: { filename: string; pixelRatio?: number; watermarkMode?: WatermarkMode; countUsage?: boolean }) {
  return exportFlyerImage({ format: "jpg", filename, pixelRatio, watermarkMode, countUsage })
}

export async function exportFlyerPdf({
  filename,
  paperSize,
  pixelRatio = 3,
  watermarkMode = "auto",
  countUsage = true,
}: {
  filename: string
  paperSize: PaperSize
  pixelRatio?: number
  watermarkMode?: WatermarkMode
  countUsage?: boolean
}) {
  const dataUrl = await captureFlyerCanvas("png", pixelRatio, { preparingKind: "pdf", watermarkMode, countUsage })
  if (!dataUrl) return false

  try {
    const dimensions = getPaperDimensions(paperSize)
    const { jsPDF } = await import("jspdf")
    const pdf = new jsPDF({ format: [dimensions.width, dimensions.height], unit: "px", hotfixes: ["px_scaling"] })
    pdf.addImage(dataUrl, "PNG", 0, 0, dimensions.width, dimensions.height)
    pdf.save(filename)
    return true
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.error("PDF export failed", error)
    }
    toast.error("Could not export PDF. Try PNG export or reload and try again.")
    return false
  }
}

export async function exportFlyerAsPdf({ filename, paperSize, pixelRatio = 3, watermarkMode = "auto", countUsage = true }: { filename: string; paperSize: PaperSize; pixelRatio?: number; watermarkMode?: WatermarkMode; countUsage?: boolean }) {
  return exportFlyerPdf({ filename, paperSize, pixelRatio, watermarkMode, countUsage })
}

function dataUrlToFile(dataUrl: string, filename: string) {
  const [metadata, base64] = dataUrl.split(",")
  const mimeType = metadata.match(/data:(.*?);base64/)?.[1] ?? "image/jpeg"
  const binary = window.atob(base64 ?? "")
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return new File([bytes], filename, { type: mimeType })
}

export async function shareFlyerToWhatsApp({
  filename,
  title,
  pixelRatio = 2,
  watermarkMode = "auto",
  countUsage = true,
}: {
  filename: string
  title: string
  pixelRatio?: number
  watermarkMode?: WatermarkMode
  countUsage?: boolean
}) {
  const dataUrl = await captureFlyerCanvas("jpg", pixelRatio, { preparingKind: "share", watermarkMode, countUsage })
  if (!dataUrl) return null

  const file = dataUrlToFile(dataUrl, filename)
  const shareData = {
    title,
    text: `${title} flyer`,
    files: [file],
  }

  if (navigator.canShare?.(shareData) && navigator.share) {
    try {
      await navigator.share(shareData)
      toast.success("Flyer ready to share on WhatsApp.")
      return "shared" as const
    } catch (error) {
      if (process.env.NODE_ENV !== "production") {
        console.warn("Native share failed; falling back to download.", error)
      }
    }
  }

  downloadDataUrl(dataUrl, filename)
  toast.success("Image downloaded. You can now share it on WhatsApp.")
  if (typeof window !== "undefined") {
    const publicUrl = window.location.href
    const waLink = `https://wa.me/?text=${encodeURIComponent(`${title} — ${publicUrl}`)}`
    window.open(waLink, "_blank")
  }
  return "downloaded" as const
}
