import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ImageEditor } from "@/components/editor/panels/ImageEditor"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"
import { STORE_PROFILE_KEY } from "@/lib/store-profile"

const saveLocalImageMock = vi.hoisted(() => vi.fn(async () => "data:image/png;base64,hero"))
const readHeroFileDimensionsMock = vi.hoisted(() => vi.fn(async () => ({ width: 3840, height: 2160 })))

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

vi.mock("@/lib/image-storage", async () => {
  const actual = await vi.importActual<typeof import("@/lib/image-storage")>("@/lib/image-storage")
  return {
    ...actual,
    saveLocalImage: saveLocalImageMock,
    useLocalImages: () => [],
  }
})

vi.mock("@/lib/hero-image/read-hero-file-dimensions", () => ({
  readHeroFileDimensions: readHeroFileDimensionsMock,
}))

describe("ImageEditor hero controls", () => {
  beforeEach(() => {
    saveLocalImageMock.mockClear()
    readHeroFileDimensionsMock.mockReset()
    readHeroFileDimensionsMock.mockResolvedValue({ width: 3840, height: 2160 })
    window.localStorage.removeItem(STORE_PROFILE_KEY)
    useEditorStore.getState().init("image-editor-hero-test", localWeekendZones())
    useEditorStore.getState().selectElement({ type: "hero" })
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
})
