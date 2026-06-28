import { render, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const readHeroPixelsMock = vi.hoisted(() => vi.fn<() => Promise<number[] | null>>())
const applyPaletteToZonesMock = vi.hoisted(() => vi.fn())

vi.mock("@/lib/palette/hero-pixels", () => ({
  readHeroPixels: readHeroPixelsMock,
}))

vi.mock("@/lib/palette/apply-to-zones", async () => {
  const actual = await vi.importActual<typeof import("@/lib/palette/apply-to-zones")>("@/lib/palette/apply-to-zones")
  return {
    ...actual,
    applyPaletteToZones: applyPaletteToZonesMock.mockImplementation(actual.applyPaletteToZones),
  }
})

import { HeroPaletteAutoSync } from "@/components/editor/HeroPaletteAutoSync"
import { useEditorStore } from "@/lib/editor-store"
import { buildPaletteWrapper } from "@/lib/palette/wrapper"
import { sampleTemplates } from "@/lib/sample-templates"
import { DEFAULT_RETAIL_PALETTE } from "@/lib/template-palette"
import type { FlyerZones } from "@/lib/types"

const REMOTE_FLYER_ID = "11111111-1111-4111-8111-111111111111"

function rawTemplateZones(): FlyerZones {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones)) as FlyerZones
  zones.hero.backgroundImage = "https://example.test/purple-hero.png"
  zones.style_json = {
    ...DEFAULT_RETAIL_PALETTE,
    product_area_background_color: "#FFF8E1",
    footer_bg: "#7A120F",
  }
  zones.productGrid.productAreaBackgroundOverride = false
  zones.footer.footerBackgroundOverride = false
  return zones
}

function customizedFlatTemplateZones(): FlyerZones {
  const zones = rawTemplateZones()
  zones.productGrid.productAreaBackground = "#123456"
  zones.footer.backgroundColor = "#654321"
  delete zones.productGrid.productAreaBackgroundOverride
  delete zones.footer.footerBackgroundOverride
  return zones
}

describe("HeroPaletteAutoSync", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    readHeroPixelsMock.mockReset()
    applyPaletteToZonesMock.mockClear()
    readHeroPixelsMock.mockResolvedValue([109, 40, 217, 255, 250, 204, 21, 255])
    const wrapper = buildPaletteWrapper({
      source: "hero-auto",
      palette: {
        ...DEFAULT_RETAIL_PALETTE,
        primary_color: "#6D28D9",
        accent_color: "#FACC15",
        grid_bg: "#6D28D9",
        product_area_background_color: "#6D28D9",
        footer_bg: "#FACC15",
        footer_background_color: "#FACC15",
        footer_text_color: "#111827",
      },
    })
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ wrapper }),
      }))
    )
    useEditorStore.getState().init(REMOTE_FLYER_ID, rawTemplateZones())
  })

  it("extracts the actual hero palette for remote flyers that still only have flat family colors", async () => {
    render(<HeroPaletteAutoSync flyerId={REMOTE_FLYER_ID} />)

    await waitFor(() => {
      expect(readHeroPixelsMock).toHaveBeenCalledWith("https://example.test/purple-hero.png")
    })
    await waitFor(() => {
      expect(useEditorStore.getState().zones?.style_json).toMatchObject({ palette_source: "hero-auto" })
    })
    expect(useEditorStore.getState().zones?.productGrid.productAreaBackground).toBe("#6D28D9")
    expect(useEditorStore.getState().zones?.productGrid.productAreaBackgroundOverride).toBe(true)
    expect(useEditorStore.getState().zones?.footer.backgroundColor).toBe("#FACC15")
    expect(useEditorStore.getState().zones?.footer.footerBackgroundOverride).toBe(true)
  })

  it("does not auto-apply over remote flat-style flyers with already customized surfaces", async () => {
    useEditorStore.getState().init(REMOTE_FLYER_ID, customizedFlatTemplateZones())

    render(<HeroPaletteAutoSync flyerId={REMOTE_FLYER_ID} />)

    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(readHeroPixelsMock).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
    expect(applyPaletteToZonesMock).not.toHaveBeenCalled()
    expect(useEditorStore.getState().zones?.productGrid.productAreaBackground).toBe("#123456")
    expect(useEditorStore.getState().zones?.footer.backgroundColor).toBe("#654321")
  })
})
