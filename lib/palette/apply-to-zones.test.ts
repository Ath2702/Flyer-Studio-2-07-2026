import { describe, expect, it } from "vitest"

import { applyPaletteToZones } from "@/lib/palette/apply-to-zones"
import { sampleTemplates } from "@/lib/sample-templates"
import type { FlyerZones, TemplateStyle } from "@/lib/types"

const PALETTE: TemplateStyle = {
  primary_color: "#166534",
  accent_color: "#FACC15",
  price_badge_color: "#B91C1C",
  discount_badge_bg: "#15803D",
  grid_border_color: "#84CC16",
  grid_bg: "#F7FEE7",
  card_bg: "#FFFFFF",
  footer_bg: "#14532D",
  footer_text_color: "#FFFFFF",
  footer_accent_color: "#BEF264",
}

function baseZones(): FlyerZones {
  return JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones)) as FlyerZones
}

describe("applyPaletteToZones", () => {
  it("maps palette roles onto the matching zone fields", () => {
    const next = applyPaletteToZones(baseZones(), PALETTE)

    expect(next.productGrid.gridBorderColor).toBe("#84CC16")
    expect(next.productGrid.productAreaBackground).toBe("#F7FEE7")
    expect(next.footer.backgroundColor).toBe("#14532D")
    expect(next.footer.textColor).toBe("#FFFFFF")
    expect(next.footer.accentColor).toBe("#BEF264")
    expect(next.hero.dateBadgeColor).toBe("#FACC15")
  })

  it("repaints the product area background from the auto palette when not manually overridden", () => {
    const zones = baseZones()
    zones.productGrid.productAreaBackgroundOverride = false

    const next = applyPaletteToZones(zones, PALETTE)

    expect(next.productGrid.productAreaBackground).toBe("#F7FEE7")
  })

  it("preserves a manual Product Area background override across a palette change", () => {
    const zones = baseZones()
    zones.productGrid.productAreaBackground = "#FFF8E1"
    zones.productGrid.productAreaBackgroundOverride = true

    const next = applyPaletteToZones(zones, PALETTE)

    // Manual override must keep winning — the auto palette's grid_bg is ignored
    // for the product area, while footer/badge roles still update normally.
    expect(next.productGrid.productAreaBackground).toBe("#FFF8E1")
    expect(next.productGrid.productAreaBackgroundOverride).toBe(true)
    expect(next.footer.backgroundColor).toBe("#14532D")
    expect(next.productGrid.gridBorderColor).toBe("#84CC16")
  })

  it("never tints the product card background — cards keep their current background", () => {
    const tintedPalette: TemplateStyle = {
      ...PALETTE,
      card_bg: "#ECFDF5",
      product_name_background_color: "#D9F99D",
    }
    const zones = baseZones()
    const before = zones.productGrid.cardBackground
    const beforeGlobal = zones.productGrid.globalCardBackground

    const next = applyPaletteToZones(zones, tintedPalette)

    // The palette's tinted card_bg must NOT leak onto the cards.
    expect(next.productGrid.cardBackground).toBe(before)
    expect(next.productGrid.globalCardBackground).toBe(beforeGlobal)
    expect(next.productGrid.cardBackground).not.toBe("#ECFDF5")
    expect(next.productGrid.productNameBackground).toBe("#D9F99D")
  })

  it("can sync the Product Area background when a hero-derived palette replaces stale grid colors", () => {
    const zones = baseZones()
    zones.productGrid.productAreaBackground = "#821414"
    zones.productGrid.productAreaBackgroundOverride = true
    zones.footer.backgroundColor = "#7A120F"

    const next = applyPaletteToZones(zones, PALETTE, { syncProductAreaBackground: true })

    expect(next.productGrid.productAreaBackground).toBe("#F7FEE7")
    expect(next.productGrid.productAreaBackgroundOverride).toBe(true)
    expect(next.footer.backgroundColor).toBe("#14532D")
    expect(next.footer.footerBackgroundOverride).toBe(true)
    expect(next.productGrid.gridBorderColor).toBe("#84CC16")
  })

  it("routes badge colours through pricing settings consistently", () => {
    const next = applyPaletteToZones(baseZones(), PALETTE)
    expect(next.pricing_settings?.price_badge_color).toBe("#B91C1C")
    expect(next.productGrid.priceBadgeColor).toBe(next.pricing_settings?.price_badge_color)
    expect(next.productGrid.discountBadgeBg).toBe(next.pricing_settings?.offer_badge_color)
  })

  it("does not mutate the input zones", () => {
    const zones = baseZones()
    const snapshot = JSON.stringify(zones)
    applyPaletteToZones(zones, PALETTE)
    expect(JSON.stringify(zones)).toBe(snapshot)
  })
})
