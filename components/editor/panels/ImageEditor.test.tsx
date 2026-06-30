import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ImageEditor } from "@/components/editor/panels/ImageEditor"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"
import { STORE_PROFILE_KEY } from "@/lib/store-profile"
import type { TemplateStyle } from "@/lib/types"

const saveLocalImageMock = vi.hoisted(() => vi.fn<() => Promise<string | null>>(async () => "data:image/png;base64,hero"))
const readHeroFileDimensionsMock = vi.hoisted(() => vi.fn(async () => ({ width: 3840, height: 2160 })))
const readHeroPixelsMock = vi.hoisted(() => vi.fn<() => Promise<number[] | null>>(async () => null))
const toastMocks = vi.hoisted(() => ({
  error: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
}))
const localImagesMock = vi.hoisted(() => ({
  items: [] as Array<{
    id: string
    display_name: string
    image_url: string
    created_at: string
    source: "library-upload"
  }>,
}))

function localWeekendZones() {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
  zones.templateSlug = "weekend-big-deals"
  zones.hero.hero_mode = "designed_image"
  zones.hero.hero_image_fit = "crop"
  zones.hero.hero_image_scale = 165
  zones.hero.hero_image_offset_x = 40
  zones.hero.hero_image_offset_y = -70
  return zones
}

vi.mock("sonner", () => ({
  toast: toastMocks,
}))

vi.mock("@/lib/image-storage", async () => {
  const actual = await vi.importActual<typeof import("@/lib/image-storage")>("@/lib/image-storage")
  return {
    ...actual,
    saveLocalImage: saveLocalImageMock,
    useLocalImages: () => localImagesMock.items,
  }
})

vi.mock("@/lib/hero-image/read-hero-file-dimensions", () => ({
  readHeroFileDimensions: readHeroFileDimensionsMock,
}))

vi.mock("@/lib/palette/hero-pixels", () => ({
  readHeroPixels: readHeroPixelsMock,
}))

describe("ImageEditor hero controls", () => {
  beforeEach(() => {
    saveLocalImageMock.mockClear()
    toastMocks.error.mockClear()
    toastMocks.success.mockClear()
    toastMocks.warning.mockClear()
    readHeroFileDimensionsMock.mockReset()
    readHeroFileDimensionsMock.mockResolvedValue({ width: 3840, height: 2160 })
    readHeroPixelsMock.mockReset()
    readHeroPixelsMock.mockResolvedValue(null)
    localImagesMock.items = []
    window.localStorage.removeItem(STORE_PROFILE_KEY)
    useEditorStore.getState().init("image-editor-hero-test", localWeekendZones())
    useEditorStore.getState().selectElement({ type: "hero" })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("resets designed hero images to a full-bleed safe focal point", () => {
    render(<ImageEditor />)

    fireEvent.click(screen.getByTestId("hero-reset-position"))

    expect(useEditorStore.getState().zones?.hero).toMatchObject({
      hero_image_fit: "fill",
      hero_image_scale: 100,
      hero_image_offset_x: 0,
      hero_image_offset_y: -80,
    })
  })

  it("blocks 4:3 designed hero uploads with a 16:9 warning", async () => {
    readHeroFileDimensionsMock.mockResolvedValueOnce({ width: 1448, height: 1086 })
    render(<ImageEditor />)

    const file = new File(["bad"], "bad-4x3.png", { type: "image/png" })

    fireEvent.change(screen.getByLabelText("Replace hero image"), { target: { files: [file] } })

    expect(await screen.findByText("Hero image is 4:3. Use 16:9 landscape to avoid cropping.")).toBeInTheDocument()
    expect(saveLocalImageMock).not.toHaveBeenCalled()
    expect(useEditorStore.getState().zones?.hero.backgroundImage).not.toBe("data:image/png;base64,hero")
  })

  it("accepts 16:9 designed hero uploads", async () => {
    readHeroFileDimensionsMock.mockResolvedValueOnce({ width: 3840, height: 2160 })
    render(<ImageEditor />)

    const file = new File(["good"], "good-16x9.png", { type: "image/png" })

    fireEvent.change(screen.getByLabelText("Replace hero image"), { target: { files: [file] } })

    await screen.findByText("Hero image matches the 16:9 landscape standard.")
    expect(saveLocalImageMock).toHaveBeenCalledWith(file, "editor-upload")
    expect(useEditorStore.getState().zones?.hero.backgroundImage).toBe("data:image/png;base64,hero")
  })

  it("stops hero uploads when image processing returns null", async () => {
    saveLocalImageMock.mockResolvedValueOnce(null)
    render(<ImageEditor />)

    const file = new File(["huge"], "huge.png", { type: "image/png" })

    fireEvent.change(screen.getByLabelText("Replace hero image"), { target: { files: [file] } })

    await waitFor(() => {
      expect(toastMocks.error).toHaveBeenCalledWith("Could not process this image. Try a smaller file or a different format.")
    })
    expect(useEditorStore.getState().zones?.hero.backgroundImage).not.toBe("data:image/png;base64,hero")
  })

  it("syncs the generated hero palette to both grid and footer after replacing the hero image", async () => {
    const zones = localWeekendZones()
    zones.productGrid.productAreaBackground = "#821414"
    zones.productGrid.productAreaBackgroundOverride = true
    zones.footer.backgroundColor = "#7A120F"
    useEditorStore.getState().init("image-editor-hero-palette-sync-test", zones)
    useEditorStore.getState().selectElement({ type: "hero" })

    const palette: TemplateStyle = {
      primary_color: "#7C3AED",
      accent_color: "#FACC15",
      price_badge_color: "#ED1648",
      discount_badge_bg: "#15803D",
      grid_border_color: "#FACC15",
      grid_bg: "#2A0538",
      card_bg: "#FFFFFF",
      footer_bg: "#21002E",
      footer_text_color: "#FFFFFF",
      footer_accent_color: "#FACC15",
    }
    readHeroPixelsMock.mockResolvedValueOnce([124, 58, 237, 255])
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            wrapper: {
              palette_source: "hero-auto",
              palette_last_generated: "2026-06-26T00:00:00.000Z",
              palette_custom: {},
              extracted_colors: [],
              palette,
              confidence_score: 0.9,
              warnings: [],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    )
    render(<ImageEditor />)

    const file = new File(["new-hero"], "flash-sale-16x9.png", { type: "image/png" })
    fireEvent.change(screen.getByLabelText("Replace hero image"), { target: { files: [file] } })

    await waitFor(() => {
      expect(useEditorStore.getState().zones?.footer.backgroundColor).toBe("#21002E")
    })
    expect(useEditorStore.getState().zones?.productGrid.productAreaBackground).toBe("#2A0538")
    expect(useEditorStore.getState().zones?.productGrid.productAreaBackgroundOverride).toBe(true)
    expect(useEditorStore.getState().zones?.footer.footerBackgroundOverride).toBe(true)
  })

  it("renders the Hero image section before the Store logo section", () => {
    render(<ImageEditor />)

    const hero = screen.getByTestId("hero-image-section")
    const logo = screen.getByTestId("store-logo-section")

    expect(hero).toBeInTheDocument()
    expect(logo).toBeInTheDocument()
    // Hero must come first in document order so the controls users reach for
    // first (the hero image) sit above the Store logo controls.
    expect(hero.compareDocumentPosition(logo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it("previews the current hero image above the replace control", () => {
    const zones = localWeekendZones()
    zones.hero.backgroundImage = "/templates/hero/weekend-big-deals.png"
    useEditorStore.getState().init("image-editor-hero-preview-test", zones)
    useEditorStore.getState().selectElement({ type: "hero" })

    render(<ImageEditor />)

    const preview = screen.getByTestId("hero-image-preview")
    const image = preview.querySelector("img")
    expect(image).not.toBeNull()
    expect(image).toHaveAttribute("src", "/templates/hero/weekend-big-deals.png")
    expect(screen.queryByTestId("hero-image-preview-empty")).toBeNull()
  })

  it("uses a green folder icon on the hero replace control", () => {
    render(<ImageEditor />)

    expect(screen.getByTestId("images-panel-title")).toHaveClass("text-emerald-600")
    expect(screen.getByTestId("hero-image-title")).toHaveClass("text-emerald-600")
    const icon = screen.getByTestId("hero-replace-icon")
    expect(icon).toHaveClass("text-emerald-600")
    // The control keeps the accessible name so existing flows keep working.
    expect(screen.getByLabelText("Replace hero image")).toBeInTheDocument()
  })

  it("shows an empty hero preview state when no hero image is set", () => {
    const zones = localWeekendZones()
    zones.hero.backgroundImage = null
    useEditorStore.getState().init("image-editor-hero-preview-empty-test", zones)
    useEditorStore.getState().selectElement({ type: "hero" })

    render(<ImageEditor />)

    expect(screen.getByTestId("hero-image-preview-empty")).toHaveTextContent("No hero image yet")
    expect(screen.getByTestId("hero-image-preview").querySelector("img")).toBeNull()
  })

  it("shows the empty logo state when no logo is uploaded", () => {
    render(<ImageEditor />)

    expect(screen.getByTestId("logo-empty-state")).toHaveTextContent("No logo uploaded")
    expect(screen.queryByTestId("logo-preview-badge")).toBeNull()
    expect(screen.getByTestId("logo-active-state")).toHaveTextContent("Upload a logo to show it on the hero or footer.")
  })

  it("previews the uploaded logo and explains where it is active", () => {
    const zones = localWeekendZones()
    zones.hero.show_logo_placeholder = true
    zones.hero.logoVisible = true
    zones.footer.logoVisible = false
    useEditorStore.getState().init("image-editor-logo-preview-test", zones)
    useEditorStore.getState().selectElement({ type: "hero" })
    window.localStorage.setItem(STORE_PROFILE_KEY, JSON.stringify({ name: "My Store", logo_url: "data:image/png;base64,logo" }))

    render(<ImageEditor />)

    expect(screen.getByTestId("logo-preview-badge")).toBeInTheDocument()
    expect(screen.queryByTestId("logo-empty-state")).toBeNull()
    expect(screen.getByTestId("logo-active-state")).toHaveTextContent("Showing on hero.")
  })

  it("labels the logo section clearly and uses compact square logo positioning", () => {
    render(<ImageEditor />)

    expect(screen.getByTestId("store-logo-title")).toHaveClass("text-emerald-600")
    expect(screen.getByTestId("image-uploads-title")).toHaveClass("text-emerald-600")
    expect(screen.getByText("Store logo")).toBeInTheDocument()
    expect(screen.getByTestId("logo-position-pad")).toBeInTheDocument()
    expect(screen.queryByText("Left")).not.toBeInTheDocument()
    expect(screen.queryByText("Center")).not.toBeInTheDocument()
    expect(screen.queryByText("Right")).not.toBeInTheDocument()

    const pad = screen.getByTestId("logo-position-pad")
    Object.defineProperty(pad, "getBoundingClientRect", {
      configurable: true,
      value: () => ({ left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100 }),
    })

    fireEvent.pointerDown(pad, { clientX: 80, clientY: 30, pointerId: 4 })

    expect(useEditorStore.getState().zones?.hero.logo_position_xy).toEqual({ x: 80, y: 30 })
  })

  it("renders uploaded image-bank assets through render-endpoint thumbnails", () => {
    localImagesMock.items = [
      {
        id: "oil-upload",
        display_name: "Sunflower Oil",
        image_url: "https://demo.supabase.co/storage/v1/object/public/image-bank/system/oil.png",
        created_at: "2026-06-30T00:00:00.000Z",
        source: "library-upload",
      },
    ]

    render(<ImageEditor />)

    const image = screen.getByAltText("Sunflower Oil")
    expect(image).toHaveAttribute(
      "src",
      "https://demo.supabase.co/storage/v1/render/image/public/image-bank/system/oil.png?width=320&height=320&resize=contain&quality=70&format=webp"
    )
    expect(image).toHaveAttribute("decoding", "async")
  })
})
