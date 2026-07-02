import { describe, expect, it } from "vitest"

import { contrastRatio, hexToRgb, hueOf, relativeLuminance, saturationOf } from "@/lib/palette/contrast"
import { mapSwatchesToPalette, selectPaletteRoles } from "@/lib/palette/roles"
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

function hueOfHex(hex: string): number {
  return hueOf(hexToRgb(hex))
}

function isReddish(hex: string): boolean {
  const hue = hueOfHex(hex)
  return hue <= 22 || hue >= 335
}

function isCoolBlueTeal(hex: string): boolean {
  const hue = hueOfHex(hex)
  return hue >= 160 && hue <= 260
}

describe("grid blends with the hero bottom", () => {
  it("derives the grid from a provided hero-bottom colour as a dark hero-tied surface", () => {
    const swatches = [swatch("#1D4ED8", 0.5), swatch("#FACC15", 0.3), swatch("#FFFFFF", 0.2)]
    const withBottom = selectPaletteRoles(swatches, { bottomColor: "#0B1B3A" }) // dark navy hero bottom
    const withoutBottom = selectPaletteRoles(swatches)

    // Grid reflects the hero bottom, not a near-white tint of the dominant.
    expect(withBottom.palette.grid_bg).not.toBe(withoutBottom.palette.grid_bg)
    expect(withBottom.report.roles.grid_bg.reason).toContain("hero bottom")
    expect(relativeLuminance(hexToRgb(withBottom.palette.grid_bg))).toBeLessThan(0.2)
    expect(saturationOf(hexToRgb(withBottom.palette.grid_bg))).toBeGreaterThan(0.05)
    expect(withBottom.palette.product_area_background_color).toBe(withBottom.palette.grid_bg)
  })

  it("falls back to the dominant-hue tint when no hero-bottom colour is given", () => {
    const swatches = [swatch("#1D4ED8", 0.6), swatch("#FFFFFF", 0.4)]
    const result = selectPaletteRoles(swatches)
    expect(result.report.roles.grid_bg.reason).toContain("dominant")
  })

  it("prefers the hero background field over the bottom band and keeps its hue (blend)", () => {
    // Purple hero field; a green product colour is also present. The grid must
    // follow the purple background (blend), never the green product / bottom band.
    const swatches = [swatch("#3A1E86", 0.4), swatch("#16A34A", 0.35), swatch("#FFFFFF", 0.25)]
    const result = selectPaletteRoles(swatches, { backgroundColor: "#3A1E86", bottomColor: "#16A34A" })
    expect(result.report.roles.grid_bg.reason).toContain("hero background")
    const rgb = hexToRgb(result.palette.grid_bg)
    expect(rgb.b).toBeGreaterThan(rgb.g) // blue/purple dominant, not green
    const gridHueDelta = (() => {
      const d = Math.abs(hueOfHex(result.palette.grid_bg) - hueOfHex("#3A1E86")) % 360
      return d > 180 ? 360 - d : d
    })()
    expect(gridHueDelta).toBeLessThan(25) // stays on the background hue (blends)
  })
})

describe("footer source modes", () => {
  const swatches = [swatch("#1D4ED8", 0.5), swatch("#B45309", 0.3), swatch("#FFFFFF", 0.2)]

  it("defaults the footer to the secondary hero colour", () => {
    const result = selectPaletteRoles(swatches)
    expect(result.report.roles.footer_bg.reason).toContain("secondary")
    expect(result.palette.footer_bg).not.toBe(selectPaletteRoles(swatches, { footerSource: "dominant" }).palette.footer_bg)
  })

  it("can drive the footer from the secondary hero colour", () => {
    const dominant = selectPaletteRoles(swatches, { footerSource: "dominant" })
    const secondary = selectPaletteRoles(swatches, { footerSource: "secondary" })
    expect(secondary.report.roles.footer_bg.reason).toContain("secondary")
    expect(secondary.palette.footer_bg).not.toBe(dominant.palette.footer_bg)
  })

  it("offers a safe classic deep-slate footer", () => {
    const result = selectPaletteRoles(swatches, { footerSource: "classic" })
    expect(result.palette.footer_bg).toBe("#1F2937")
  })
})

describe("secondary hero colour selection", () => {
  it("excludes near-white and near-black support noise from the default footer", () => {
    const result = selectPaletteRoles([
      swatch("#C8102E", 0.44),
      swatch("#FFFFFF", 0.24),
      swatch("#070707", 0.22),
      swatch("#FFB81C", 0.1),
    ])

    const footerHue = hueOfHex(result.palette.footer_bg)
    expect(footerHue).toBeGreaterThanOrEqual(30)
    expect(footerHue).toBeLessThanOrEqual(70)
    expect(result.palette.footer_bg).not.toBe("#FFFFFF")
    expect(result.palette.footer_bg).not.toBe("#070707")
    expect(contrastRatio(result.palette.footer_text_color, result.palette.footer_bg)).toBeGreaterThanOrEqual(4.5)
  })

  it("uses a secondary with a clear hue delta from the primary", () => {
    const result = selectPaletteRoles([
      swatch("#C8102E", 0.5),
      swatch("#9F1239", 0.28),
      swatch("#FFB81C", 0.22),
    ])

    expect(Math.abs(hueOfHex(result.palette.footer_bg) - hueOfHex("#C8102E"))).toBeGreaterThanOrEqual(35)
  })
})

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

describe("Hero Palette Engine v2 role selection", () => {
  it("purple/yellow/red flash-sale hero -> purple grid with gold footer, NOT red", () => {
    const { palette } = selectPaletteRoles([
      swatch("#6D28D9", 0.55), // dominant violet background
      swatch("#FACC15", 0.25), // gold title
      swatch("#DC2626", 0.2), //  red basket accent
    ])
    const footerHue = hueOfHex(palette.footer_bg)
    expect(footerHue).toBeGreaterThanOrEqual(35)
    expect(footerHue).toBeLessThanOrEqual(65)
    expect(isReddish(palette.footer_bg)).toBe(false)
    // The grid border follows the dominant violet too, not the red.
    expect(isReddish(palette.grid_border_color)).toBe(false)
    // The red basket colour is still available as the price badge.
    expect(isReddish(palette.price_badge_color)).toBe(true)
  })

  it("pink/rose/gold beauty hero -> gold footer, never blue/teal", () => {
    const { palette } = selectPaletteRoles([
      swatch("#DB2777", 0.55), // dominant rose/magenta
      swatch("#F59E0B", 0.25), // gold
      swatch("#7F1D1D", 0.2), //  dark maroon
    ])
    expect(isCoolBlueTeal(palette.footer_bg)).toBe(false)
    const footerHue = hueOfHex(palette.footer_bg)
    expect(footerHue).toBeGreaterThanOrEqual(35)
    expect(footerHue).toBeLessThanOrEqual(60)
    expect(isCoolBlueTeal(palette.grid_border_color)).toBe(false)
  })

  it("red/gold grocery hero -> coherent warm footer/border/grid", () => {
    const { palette } = selectPaletteRoles([swatch("#C8102E", 0.6), swatch("#FFB81C", 0.4)])
    const footerHue = hueOfHex(palette.footer_bg)
    expect(footerHue).toBeGreaterThanOrEqual(35)
    expect(footerHue).toBeLessThanOrEqual(60)
    expect(isReddish(palette.grid_border_color)).toBe(true)
    expect(isCoolBlueTeal(palette.footer_bg)).toBe(false)
    // Accent stays the warm gold highlight.
    const accentHue = hueOfHex(palette.accent_color)
    expect(accentHue).toBeGreaterThanOrEqual(35)
    expect(accentHue).toBeLessThanOrEqual(60)
  })

  it("keeps card background white and uses #C61515 ONLY when no hero red exists", () => {
    const { palette } = selectPaletteRoles([swatch("#2563EB", 0.6), swatch("#22D3EE", 0.4)])
    expect(palette.card_bg).toBe("#FFFFFF")
    expect(palette.price_badge_color).toBe("#C61515")
  })

  it("generates a grid background that is a light, readable tint", () => {
    for (const hero of ["#6D28D9", "#DB2777", "#C8102E", "#166534", "#1D4ED8"]) {
      const { palette } = selectPaletteRoles([swatch(hero, 0.7), swatch("#FACC15", 0.3)])
      const gridLum = relativeLuminance(hexToRgb(palette.grid_bg))
      expect(gridLum).toBeLessThan(0.28)
      expect(palette.grid_bg).not.toBe("#FFFFFF")
    }
  })

  it("keeps footer text WCAG-safe on every generated footer", () => {
    for (const hero of ["#6D28D9", "#DB2777", "#C8102E", "#166534", "#1D4ED8"]) {
      const { palette } = selectPaletteRoles([swatch(hero, 0.7), swatch("#FACC15", 0.3)])
      expect(contrastRatio(palette.footer_text_color, palette.footer_bg)).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(palette.footer_accent_color, palette.footer_bg)).toBeGreaterThanOrEqual(3)
    }
  })

  it("returns a debug report explaining why footer_bg and grid_border were chosen", () => {
    const { report, palette } = selectPaletteRoles([swatch("#6D28D9", 0.55), swatch("#FACC15", 0.3), swatch("#DC2626", 0.15)])
    expect(report.roles.footer_bg.hex).toBe(palette.footer_bg)
    expect(report.roles.grid_border.hex).toBe(palette.grid_border_color)
    expect(report.roles.footer_bg.reason).toMatch(/dominant|hero/i)
    expect(report.roles.price_badge.reason).toMatch(/red|fallback/i)
    expect(report.vivid).toContain("#6D28D9")
  })
})
