import { describe, expect, it } from "vitest"

import {
  classifyPaletteSource,
  describeHeroPalette,
  describeRegenerateDecision,
  shouldRegenerateHeroPalette,
} from "@/lib/flyer/palette-extraction"
import { hexToRgb, hueOf } from "@/lib/palette/contrast"
import { buildPaletteWrapper, PALETTE_ENGINE_VERSION } from "@/lib/palette/wrapper"
import { DEFAULT_RETAIL_PALETTE } from "@/lib/template-palette"
import { sampleTemplates } from "@/lib/sample-templates"
import type { FlyerZones } from "@/lib/types"

function freshTemplateZones(): FlyerZones {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones)) as FlyerZones
  zones.hero.backgroundImage = "https://example.test/hero.png"
  delete (zones as Partial<FlyerZones>).style_json
  return zones
}

function pixels(spec: Array<[string, number]>): number[] {
  const out: number[] = []
  for (const [hex, count] of spec) {
    const { r, g, b } = hexToRgb(hex)
    for (let i = 0; i < count; i += 1) out.push(r, g, b, 255)
  }
  return out
}

describe("classifyPaletteSource", () => {
  it("treats a flat template style (or nothing) as family_fallback", () => {
    expect(classifyPaletteSource(undefined)).toBe("family_fallback")
    expect(classifyPaletteSource(DEFAULT_RETAIL_PALETTE)).toBe("family_fallback")
  })

  it("classifies a hero-auto wrapper as hero_extracted", () => {
    const wrapper = buildPaletteWrapper({ palette: DEFAULT_RETAIL_PALETTE, source: "hero-auto" })
    expect(classifyPaletteSource(wrapper)).toBe("hero_extracted")
  })

  it("classifies a manual/admin wrapper as template_curated", () => {
    const wrapper = buildPaletteWrapper({ palette: DEFAULT_RETAIL_PALETTE, source: "manual" })
    expect(classifyPaletteSource(wrapper)).toBe("template_curated")
    expect(classifyPaletteSource(buildPaletteWrapper({ palette: DEFAULT_RETAIL_PALETTE, source: "template_default" }))).toBe(
      "template_curated"
    )
  })
})

describe("shouldRegenerateHeroPalette", () => {
  it("regenerates for a fresh template hero with only flat/family style", () => {
    expect(shouldRegenerateHeroPalette(freshTemplateZones())).toBe(true)
  })

  it("regenerates for a saved template flyer that still only has pre-set flat family colors", () => {
    const zones = freshTemplateZones()
    zones.style_json = {
      ...DEFAULT_RETAIL_PALETTE,
      product_area_background_color: "#FFF8E1",
      footer_bg: "#7A120F",
    }
    expect(classifyPaletteSource(zones.style_json)).toBe("family_fallback")
    expect(shouldRegenerateHeroPalette(zones)).toBe(true)
  })

  it("does NOT regenerate a saved flat-style flyer whose current surfaces already differ from the template defaults", () => {
    const zones = freshTemplateZones()
    zones.style_json = {
      ...DEFAULT_RETAIL_PALETTE,
      product_area_background_color: "#FFF8E1",
      footer_bg: "#7A120F",
    }
    zones.productGrid.productAreaBackground = "#123456"
    zones.footer.backgroundColor = "#654321"
    delete zones.productGrid.productAreaBackgroundOverride
    delete zones.footer.footerBackgroundOverride

    expect(classifyPaletteSource(zones.style_json)).toBe("family_fallback")
    expect(shouldRegenerateHeroPalette(zones, sampleTemplates[0])).toBe(false)
    expect(describeRegenerateDecision(zones, sampleTemplates[0]).reason).toMatch(/template default/i)
  })

  it("does NOT regenerate over explicit product-grid or footer surface overrides", () => {
    const zones = freshTemplateZones()
    zones.productGrid.productAreaBackgroundOverride = true
    expect(shouldRegenerateHeroPalette(zones)).toBe(false)

    zones.productGrid.productAreaBackgroundOverride = false
    zones.footer.footerBackgroundOverride = true
    expect(shouldRegenerateHeroPalette(zones)).toBe(false)
    expect(describeRegenerateDecision(zones).reason).toMatch(/override/i)
  })

  it("does NOT regenerate once a hero-extracted palette wrapper is present (no stale leakage / no re-clobber)", () => {
    const zones = freshTemplateZones()
    zones.style_json = buildPaletteWrapper({
      palette: DEFAULT_RETAIL_PALETTE,
      source: "hero-auto",
      confidence_score: 0.9,
      imageHash: "hero-url:https://example.test/hero.png",
      engineVersion: PALETTE_ENGINE_VERSION,
    })
    expect(shouldRegenerateHeroPalette(zones)).toBe(false)
  })

  it("regenerates a hero-extracted wrapper stamped by an older engine version", () => {
    const zones = freshTemplateZones()
    zones.style_json = buildPaletteWrapper({
      palette: DEFAULT_RETAIL_PALETTE,
      source: "hero-auto",
      confidence_score: 0.9,
      imageHash: "hero-url:https://example.test/hero.png",
      engineVersion: PALETTE_ENGINE_VERSION - 1,
    })

    expect(shouldRegenerateHeroPalette(zones)).toBe(true)
    expect(describeRegenerateDecision(zones).reason).toMatch(/older engine/i)
  })

  it("regenerates a hero-extracted wrapper with no engine version stamp (pre-v2 palette)", () => {
    const zones = freshTemplateZones()
    zones.style_json = buildPaletteWrapper({
      palette: DEFAULT_RETAIL_PALETTE,
      source: "hero-auto",
      confidence_score: 0.9,
      imageHash: "hero-url:https://example.test/hero.png",
      // no engineVersion → treated as pre-v2 → stale
    })

    expect(shouldRegenerateHeroPalette(zones)).toBe(true)
    expect(describeRegenerateDecision(zones).reason).toMatch(/older engine/i)
  })

  it("regenerates a hero-extracted wrapper when confidence is low", () => {
    const zones = freshTemplateZones()
    zones.style_json = buildPaletteWrapper({
      palette: DEFAULT_RETAIL_PALETTE,
      source: "hero-auto",
      confidence_score: 0.4,
      imageHash: "hero-url:https://example.test/hero.png",
      engineVersion: PALETTE_ENGINE_VERSION,
    })

    expect(shouldRegenerateHeroPalette(zones)).toBe(true)
    expect(describeRegenerateDecision(zones).reason).toMatch(/low confidence/i)
  })

  it("regenerates a hero-extracted wrapper when the hero image changed", () => {
    const zones = freshTemplateZones()
    zones.style_json = buildPaletteWrapper({
      palette: DEFAULT_RETAIL_PALETTE,
      source: "hero-auto",
      confidence_score: 0.9,
      imageHash: "hero-url:https://example.test/old-hero.png",
      engineVersion: PALETTE_ENGINE_VERSION,
    })

    expect(shouldRegenerateHeroPalette(zones)).toBe(true)
    expect(describeRegenerateDecision(zones).reason).toMatch(/hero image changed/i)
  })

  it("does NOT regenerate over an explicitly curated template palette (curated wins)", () => {
    const zones = freshTemplateZones()
    zones.style_json = buildPaletteWrapper({ palette: DEFAULT_RETAIL_PALETTE, source: "manual" })
    expect(shouldRegenerateHeroPalette(zones)).toBe(false)
    expect(describeRegenerateDecision(zones).reason).toMatch(/protect/i)
  })

  it("does NOT regenerate when there is no hero image", () => {
    const zones = freshTemplateZones()
    zones.hero.backgroundImage = ""
    expect(shouldRegenerateHeroPalette(zones)).toBe(false)
  })

  it("does NOT regenerate for null zones", () => {
    expect(shouldRegenerateHeroPalette(null)).toBe(false)
  })
})

describe("describeHeroPalette (debug helper)", () => {
  it("uses the CURRENT image's pixels — a purple hero yields a purple footer", () => {
    const result = describeHeroPalette(pixels([["#6D28D9", 220], ["#FACC15", 40], ["#DC2626", 30]]))
    const footerHue = hueOf(hexToRgb(result.palette.footer_bg))
    expect(footerHue).toBeGreaterThanOrEqual(35)
    expect(footerHue).toBeLessThanOrEqual(65)
    expect(result.report.roles.footer_bg.hex).toBe(result.palette.footer_bg)
  })

  it("regenerates a different palette when the hero image source changes", () => {
    const purple = describeHeroPalette(pixels([["#6D28D9", 220], ["#FACC15", 40]]))
    const pink = describeHeroPalette(pixels([["#DB2777", 220], ["#F59E0B", 40]]))
    expect(purple.palette.footer_bg).not.toBe(pink.palette.footer_bg)
  })

  it("falls back safely when extraction yields no pixels", () => {
    const result = describeHeroPalette([])
    expect(result.confidence_score).toBe(0)
    expect(result.warnings).toContain("no-pixels-extracted")
    expect(result.palette.card_bg).toBe("#FFFFFF")
  })
})
