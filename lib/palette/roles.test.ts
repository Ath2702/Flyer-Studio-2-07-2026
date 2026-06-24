import { describe, expect, it } from "vitest"

import { contrastRatio, hexToRgb, hueOf, relativeLuminance, saturationOf } from "@/lib/palette/contrast"
import { mapSwatchesToPalette } from "@/lib/palette/roles"
import type { Swatch } from "@/lib/palette/extract"

function swatch(hex: string, population: number): Swatch {
  const rgb = hexToRgb(hex)
  return {
    hex,
    rgb,
    population,
    saturation: saturationOf(rgb),
    luminance: relativeLuminance(rgb),
    hue: hueOf(rgb),
  }
}

describe("mapSwatchesToPalette", () => {
  it("maps the dominant vivid colour to primary and a different-hue colour to accent", () => {
    const swatches = [swatch("#166534", 0.5), swatch("#FACC15", 0.3), swatch("#FFFFFF", 0.2)]
    const { palette } = mapSwatchesToPalette(swatches)

    expect(palette.primary_color).toBe("#166534")
    expect(palette.accent_color).toBe("#FACC15")
    expect(palette.card_bg).toBe("#FFFFFF")
  })

  it("guarantees footer text is legible on the footer background", () => {
    const { palette } = mapSwatchesToPalette([swatch("#1D4ED8", 0.6), swatch("#FACC15", 0.4)])
    expect(contrastRatio(palette.footer_text_color, palette.footer_bg)).toBeGreaterThanOrEqual(4.5)
  })

  it("is deterministic for the same input", () => {
    const swatches = [swatch("#B91C1C", 0.5), swatch("#0EA5E9", 0.5)]
    expect(mapSwatchesToPalette(swatches)).toEqual(mapSwatchesToPalette(swatches))
  })

  it("cycles the accent candidate by variant", () => {
    const swatches = [swatch("#166534", 0.4), swatch("#FACC15", 0.3), swatch("#0EA5E9", 0.3)]
    const v0 = mapSwatchesToPalette(swatches, { variant: 0 }).palette.accent_color
    const v1 = mapSwatchesToPalette(swatches, { variant: 1 }).palette.accent_color
    expect(v0).not.toBe(v1)
  })

  it("flags a washed-out hero with low confidence and warnings", () => {
    const result = mapSwatchesToPalette([swatch("#EFEFEF", 0.7), swatch("#E5E5E5", 0.3)])
    expect(result.warnings).toContain("low-saturation-hero")
    expect(result.confidence_score).toBeLessThan(0.5)
  })

  it("returns retail defaults and zero confidence with no swatches", () => {
    const result = mapSwatchesToPalette([])
    expect(result.confidence_score).toBe(0)
    expect(result.warnings).toContain("no-pixels-extracted")
    expect(result.palette.card_bg).toBe("#FFFFFF")
  })
})
