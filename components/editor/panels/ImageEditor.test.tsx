import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ImageEditor } from "@/components/editor/panels/ImageEditor"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"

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

    fireEvent.change(screen.getByLabelText("Replace image"), { target: { files: [file] } })

    expect(await screen.findByText("Hero image is 4:3. Use 16:9 landscape to avoid cropping.")).toBeInTheDocument()
    expect(saveLocalImageMock).not.toHaveBeenCalled()
    expect(useEditorStore.getState().zones?.hero.backgroundImage).not.toBe("data:image/png;base64,hero")
  })

  it("accepts 16:9 designed hero uploads", async () => {
    readHeroFileDimensionsMock.mockResolvedValueOnce({ width: 3840, height: 2160 })
    render(<ImageEditor />)

    const file = new File(["good"], "good-16x9.png", { type: "image/png" })

    fireEvent.change(screen.getByLabelText("Replace image"), { target: { files: [file] } })

    await screen.findByText("Hero image matches the 16:9 landscape standard.")
    expect(saveLocalImageMock).toHaveBeenCalledWith(file, "editor-upload")
    expect(useEditorStore.getState().zones?.hero.backgroundImage).toBe("data:image/png;base64,hero")
  })

  it("labels the logo section clearly and uses compact square logo positioning", () => {
    render(<ImageEditor />)

    expect(screen.getByText("Your Store Logo")).toBeInTheDocument()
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
