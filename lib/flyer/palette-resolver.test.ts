import { describe, expect, it } from "vitest"

import { contrastRatio, hexToRgb, hueOf, relativeLuminance } from "@/lib/palette/contrast"
import { resolveFlyerSurfacePalette } from "@/lib/flyer/palette-resolver"
import { DEFAULT_RETAIL_PALETTE } from "@/lib/template-palette"
import { sampleTemplates } from "@/lib/sample-templates"
import type { FlyerZones, TemplateDefinition } from "@/lib/types"

function zonesFor(slug: string): FlyerZones {
  const template = sampleTemplates.find((item) => item.slug === slug)
  if (!template) throw new Error(`Missing template fixture: ${slug}`)
  return JSON.parse(JSON.stringify(template.defaultZones)) as FlyerZones
}

function templateFor(slug: string): TemplateDefinition {
  const template = sampleTemplates.find((item) => item.slug === slug)
  if (!template) throw new Error(`Missing template fixture: ${slug}`)
  return JSON.parse(JSON.stringify(template)) as TemplateDefinition
}

function removeSavedPriceBadgeColor(zones: FlyerZones) {
  if (zones.pricing_settings) delete (zones.pricing_settings as Partial<NonNullable<FlyerZones["pricing_settings"]>>).price_badge_color
  delete (zones.productGrid as Partial<FlyerZones["productGrid"]>).priceBadgeColor
}

describe("resolveFlyerSurfacePalette", () => {
  it("turns the default red hero palette into dark red grid gutters and an accent footer", () => {
    expect(resolveFlyerSurfacePalette(zonesFor("weekend-big-deals"))).toMatchObject({
      heroDominant: "#B91C1C",
      gridBackground: "#821414",
      gridGutter: "#821414",
      gridBorder: "#FFB300",
      footerBackground: "#7A120F",
      footerText: "#FFFFFF",
      footerAccent: "#FFB300",
      priceBadgeBackground: "#ED1648",
      priceBadgeText: "#FFFFFF",
    })
  })

  it("turns the default blue hero palette into blue grid gutters and an accent footer", () => {
    expect(resolveFlyerSurfacePalette(zonesFor("dairy-breakfast-saver"))).toMatchObject({
      heroDominant: "#1D4ED8",
      gridBackground: "#143797",
      gridGutter: "#143797",
      gridBorder: "#FACC15",
      footerBackground: "#0F2F66",
      footerText: "#FFFFFF",
      footerAccent: "#FACC15",
      priceBadgeBackground: "#ED1648",
      priceBadgeText: "#FFFFFF",
    })
  })

  it("preserves explicit product area/footer overrides but ignores manual divider overrides", () => {
    const zones = zonesFor("weekend-big-deals")
    zones.productGrid.productAreaBackground = "#ECFDF5"
    zones.productGrid.gridBorderColor = "#000000"
    zones.productGrid.productAreaBackgroundManualOverride = true
    zones.footer.backgroundColor = "#134E4A"
    zones.footer.footerBackgroundManualOverride = true
    zones.footer.textColor = "#FFFFFF"
    zones.footer.footerTextColorOverride = true
    zones.footer.accentColor = "#FDE68A"
    zones.footer.footerAccentColorOverride = true

    const result = resolveFlyerSurfacePalette(zones)

    expect(result).toMatchObject({
      gridBackground: "#ECFDF5",
      gridGutter: "#ECFDF5",
      footerBackground: "#134E4A",
      footerText: "#FFFFFF",
      footerAccent: "#FDE68A",
    })
    expect(result.gridBorder).not.toBe("#000000")
  })

  it("manual grid and footer overrides win over hero-derived palette_custom", () => {
    const zones = zonesFor("weekend-big-deals")
    zones.productGrid.productAreaBackground = "#ECFDF5"
    zones.productGrid.productAreaBackgroundOverride = true
    zones.productGrid.productAreaBackgroundManualOverride = true
    zones.footer.backgroundColor = "#134E4A"
    zones.footer.footerBackgroundOverride = true
    zones.footer.footerBackgroundManualOverride = true
    zones.style_json = {
      palette_source: "hero-auto",
      palette_last_generated: "2026-06-29T00:00:00.000Z",
      palette_custom: {
        heroDominant: "#6D28D9",
        heroSecondary: "#FACC15",
        gridBackground: "#2A0538",
        footerBackground: "#FACC15",
        footerText: "#111827",
      },
    }

    const result = resolveFlyerSurfacePalette(zones)

    expect(result.gridBackground).toBe("#ECFDF5")
    expect(result.footerBackground).toBe("#134E4A")
  })

  it("auto-applied override flags re-derive from current hero palette", () => {
    const zones = zonesFor("weekend-big-deals")
    zones.productGrid.productAreaBackground = "#ECFDF5"
    zones.productGrid.productAreaBackgroundOverride = true
    zones.footer.backgroundColor = "#134E4A"
    zones.footer.footerBackgroundOverride = true
    zones.style_json = {
      palette_source: "hero-auto",
      palette_last_generated: "2026-06-29T00:00:00.000Z",
      palette_custom: {
        heroDominant: "#6D28D9",
        heroSecondary: "#FACC15",
        gridBackground: "#2A0538",
        footerBackground: "#FACC15",
        footerText: "#111827",
      },
    }

    const result = resolveFlyerSurfacePalette(zones)

    expect(result.gridBackground).toBe("#2A0538")
    expect(result.footerBackground).toBe("#FACC15")
    expect(result.gridBackground).not.toBe(DEFAULT_RETAIL_PALETTE.grid_bg)
  })

  it("derives a dark grid from heroSecondary when heroDominant is too light", () => {
    const zones = zonesFor("weekend-big-deals")
    zones.productGrid.productAreaBackground = DEFAULT_RETAIL_PALETTE.grid_bg
    zones.productGrid.productAreaBackgroundOverride = true
    zones.style_json = {
      palette_source: "hero-auto",
      palette_last_generated: "2026-06-29T00:00:00.000Z",
      palette_custom: {
        heroDominant: "#FDE68A",
        heroSecondary: "#1D4ED8",
      },
    }

    const result = resolveFlyerSurfacePalette(zones)
    const gridHue = hueOf(hexToRgb(result.gridBackground))

    expect(gridHue).toBeGreaterThanOrEqual(200)
    expect(gridHue).toBeLessThanOrEqual(240)
    expect(relativeLuminance(hexToRgb(result.gridBackground))).toBeLessThan(0.2)
    expect(result.gridBackground).not.toBe(DEFAULT_RETAIL_PALETTE.grid_bg)
  })

  it("falls back when the hero secondary footer blends into the hero background", () => {
    const zones = zonesFor("weekend-big-deals")
    zones.style_json = {
      palette_source: "hero-auto",
      palette_last_generated: "2026-06-29T00:00:00.000Z",
      palette_custom: {
        heroDominant: "#7C3AED",
        heroBackground: "#FDE68A",
        heroSecondary: "#FACC15",
        accent: "#0F766E",
      },
    }

    const result = resolveFlyerSurfacePalette(zones)

    expect(result.footerBackground).not.toBe("#FACC15")
    expect(contrastRatio(result.footerBackground, "#FDE68A")).toBeGreaterThanOrEqual(3)
  })

  it("lets an explicit product area override win even when it matches the template default", () => {
    const zones = zonesFor("weekend-big-deals")
    zones.productGrid.productAreaBackground = "#FFF8E1"
    zones.productGrid.productAreaBackgroundOverride = true
    zones.productGrid.productAreaBackgroundManualOverride = true
    zones.productGrid.globalCardBackground = "#FFFFFF"
    zones.footer.backgroundColor = "#7A120F"
    zones.footer.footerBackgroundManualOverride = true

    const result = resolveFlyerSurfacePalette(zones)

    expect(result.gridBackground).toBe("#FFF8E1")
    expect(result.gridGutter).toBe("#FFF8E1")
    expect(result.cardBackground).toBe("#FFFFFF")
    expect(result.footerBackground).toBe("#7A120F")
  })

  it("uses style_json.palette_custom for blue/teal hygiene surfaces without tinting grid or footer red", () => {
    const base = templateFor("household-value-days")
    const template: TemplateDefinition = {
      ...base,
      slug: "beauty-hygiene-flash-deals",
      name: "Beauty Hygiene Flash Deals",
      primary_product_category: "beauty-personal-care",
      product_categories: ["beauty-personal-care", "bathroom-hygiene"],
      style_json: {
        palette_custom: {
          primary: "#0F766E",
          secondary: "#0E7490",
          accent: "#22C55E",
        },
      } as unknown as TemplateDefinition["style_json"],
    }
    const zones = JSON.parse(JSON.stringify(base.defaultZones)) as FlyerZones
    zones.templateSlug = template.slug
    zones.style_json = undefined

    const result = resolveFlyerSurfacePalette(zones, template)

    expect(result).toMatchObject({
      gridBackground: "#08413D",
      gridBorder: "#22C55E",
      footerBackground: "#0E7490",
      footerAccent: "#6FD996",
      priceBadgeBackground: "#C61515",
    })
    expect(result.gridBorder).not.toBe("#ED1648")
    expect(result.footerBackground).not.toBe("#FFD700")
  })

  it("uses saved palette_custom roles before category or slug fallback colors", () => {
    const base = templateFor("daily-staples-super-sale")
    const template: TemplateDefinition = {
      ...base,
      style_json: {
        palette_source: "hero-auto",
        palette_last_generated: "2026-06-23T00:00:00.000Z",
        palette_custom: {
          heroDominant: "#0F766E",
          heroBackground: "#CCFBF1",
          heroSecondary: "#0E7490",
          accent: "#22C55E",
          gridBackground: "#0B534D",
          gridGutter: "#083F3A",
          gridBorder: "#22C55E",
          footerBackground: "#0E7490",
          footerText: "#FFFFFF",
          footerAccent: "#6FD996",
          priceBadgeBackground: "#0F766E",
          priceBadgeText: "#FFFFFF",
          dateBadgeBackground: "#22C55E",
          dateBadgeText: "#052E16",
          cardBackground: "#F0FDFA",
          cardBorder: "#99F6E4",
        },
      } as unknown as TemplateDefinition["style_json"],
    }
    const zones = JSON.parse(JSON.stringify(base.defaultZones)) as FlyerZones
    zones.templateSlug = template.slug

    const result = resolveFlyerSurfacePalette(zones, template)

    expect(result).toMatchObject({
      heroDominant: "#0F766E",
      gridBackground: "#0B534D",
      gridGutter: "#083F3A",
      gridBorder: "#22C55E",
      footerBackground: "#0E7490",
      footerText: "#FFFFFF",
      footerAccent: "#6FD996",
      priceBadgeBackground: "#0F766E",
      priceBadgeText: "#FFFFFF",
      dateBadgeBackground: "#22C55E",
      dateBadgeText: "#052E16",
      cardBackground: "#FFFFFF",
      productNameBackground: "#F0FDFA",
      cardBorder: "#99F6E4",
    })
    expect(result.gridBackground).not.toBe("#B06200")
  })

  it("uses flyer-level style_json.palette_custom before template fallback colors", () => {
    const zones = zonesFor("daily-staples-super-sale")
    zones.style_json = {
      palette_source: "hero-auto",
      palette_last_generated: "2026-06-23T00:00:00.000Z",
      palette_custom: {
        heroDominant: "#0F766E",
        heroBackground: "#CCFBF1",
        heroSecondary: "#0E7490",
        accent: "#22C55E",
        gridBackground: "#0B534D",
        gridGutter: "#083F3A",
        gridBorder: "#22C55E",
        footerBackground: "#0E7490",
        footerText: "#FFFFFF",
        footerAccent: "#6FD996",
        priceBadgeBackground: "#0F766E",
        priceBadgeText: "#FFFFFF",
        dateBadgeBackground: "#22C55E",
        dateBadgeText: "#052E16",
        cardBackground: "#F0FDFA",
        cardBorder: "#99F6E4",
      },
    }

    expect(resolveFlyerSurfacePalette(zones)).toMatchObject({
      gridBackground: "#0B534D",
      footerBackground: "#0E7490",
      priceBadgeBackground: "#0F766E",
      dateBadgeBackground: "#22C55E",
    })
  })

  it("does not let a stale near-white footer override a hero-extracted footer palette", () => {
    const zones = zonesFor("weekend-big-deals")
    zones.footer.backgroundColor = "#FFFFFF"
    zones.footer.textColor = "#111827"
    zones.style_json = {
      palette_source: "hero-auto",
      palette_last_generated: "2026-06-27T00:00:00.000Z",
      palette_custom: {
        heroDominant: "#6D28D9",
        heroSecondary: "#FACC15",
        footerBackground: "#FACC15",
        footerText: "#111827",
        footerAccent: "#6D28D9",
      },
    }

    const result = resolveFlyerSurfacePalette(zones)

    expect(result.footerBackground).toBe("#FACC15")
    expect(result.footerBackground).not.toBe("#FFFFFF")
    expect(contrastRatio(result.footerText, result.footerBackground)).toBeGreaterThanOrEqual(4.5)
  })

  it("uses warm grocery color_palette values for surfaces while the default price badge stays retail red", () => {
    const result = resolveFlyerSurfacePalette(zonesFor("daily-staples-super-sale"))

    expect(result).toMatchObject({
      heroDominant: "#FB8C00",
      gridBackground: "#B06200",
      gridBorder: "#FBC02D",
      footerBackground: "#9A3412",
      priceBadgeBackground: "#C61515",
    })
    expect(result.gridBackground).not.toBe("#A60F32")
    expect(result.priceBadgeBackground).not.toBe("#ED1648")
  })

  it("uses cool cleaning fallback colors instead of yellow footers for home-care templates", () => {
    const result = resolveFlyerSurfacePalette(zonesFor("home-care-value-days"))

    expect(result).toMatchObject({
      heroDominant: "#0288D1",
      gridBackground: "#015F92",
      gridBorder: "#14B8A6",
      footerBackground: "#0F3A5B",
      priceBadgeBackground: "#C61515",
    })
    expect(result.gridBorder).not.toBe("#ED1648")
    expect(result.footerBackground).not.toBe("#FFD700")
  })

  it("keeps footer text contrast safe for resolved palettes", () => {
    for (const slug of ["daily-staples-super-sale", "home-care-value-days", "weekend-big-deals", "dairy-breakfast-saver"]) {
      const result = resolveFlyerSurfacePalette(zonesFor(slug))
      expect(contrastRatio(result.footerText, result.footerBackground)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it("keeps date badge text contrast safe for resolved palettes", () => {
    for (const slug of ["daily-staples-super-sale", "home-care-value-days", "weekend-big-deals", "dairy-breakfast-saver"]) {
      const result = resolveFlyerSurfacePalette(zonesFor(slug))
      expect(contrastRatio(result.dateBadgeText, result.dateBadgeBackground)).toBeGreaterThanOrEqual(4.5)
    }
  })

  const isReddishHue = (hex: string) => {
    const hue = hueOf(hexToRgb(hex))
    return hue <= 20 || hue >= 340
  }

  it("keeps a cool category cool even when the template primary is reddish (no custom palette)", () => {
    const base = templateFor("household-value-days")
    const template: TemplateDefinition = {
      ...base,
      slug: "hygiene-reddish-primary-guard",
      name: "Hygiene Reddish Primary",
      description: "",
      campaign_type: undefined,
      occasion_key: undefined,
      tags: [],
      primary_product_category: "beauty-personal-care",
      product_categories: ["beauty-personal-care"],
      color_palette: { primary: "#D32F2F" } as unknown as TemplateDefinition["color_palette"],
      style: DEFAULT_RETAIL_PALETTE,
      style_json: undefined,
    }
    const zones = JSON.parse(JSON.stringify(base.defaultZones)) as FlyerZones
    zones.templateSlug = template.slug
    zones.style_json = undefined
    zones.productGrid.productAreaBackground = DEFAULT_RETAIL_PALETTE.grid_bg
    zones.productGrid.gridBorderColor = DEFAULT_RETAIL_PALETTE.grid_border_color
    zones.footer.backgroundColor = DEFAULT_RETAIL_PALETTE.footer_bg

    const result = resolveFlyerSurfacePalette(zones, template)

    // Grid/footer stay in the cool hygiene lane, never a red grid.
    expect(isReddishHue(result.gridBackground)).toBe(false)
    expect(result.footerBackground).toBe("#0E7490")
  })

  it("maps a warm gold hero with no product category to a warm grocery surface, not red", () => {
    const base = templateFor("weekend-big-deals")
    const template: TemplateDefinition = {
      ...base,
      slug: "golden-value-days-guard",
      name: "Golden Value Days",
      description: "",
      campaign_type: undefined,
      occasion_key: undefined,
      tags: [],
      primary_product_category: undefined,
      product_categories: [],
      color_palette: { primary: "#E0A21A" } as unknown as TemplateDefinition["color_palette"],
      style: DEFAULT_RETAIL_PALETTE,
      style_json: undefined,
    }
    const zones = JSON.parse(JSON.stringify(base.defaultZones)) as FlyerZones
    zones.templateSlug = template.slug
    zones.style_json = undefined
    zones.productGrid.productAreaBackground = DEFAULT_RETAIL_PALETTE.grid_bg
    zones.productGrid.gridBorderColor = DEFAULT_RETAIL_PALETTE.grid_border_color
    zones.footer.backgroundColor = DEFAULT_RETAIL_PALETTE.footer_bg

    const result = resolveFlyerSurfacePalette(zones, template)

    expect(isReddishHue(result.gridBackground)).toBe(false)
    expect(result.footerBackground).toBe("#9A3412")
  })

  it("uses the retail red price badge fallback when no price badge color is saved", () => {
    const base = templateFor("daily-staples-super-sale")
    const template: TemplateDefinition = {
      ...base,
      slug: "retail-price-fallback",
      style: DEFAULT_RETAIL_PALETTE,
      style_json: undefined,
    }
    const zones = JSON.parse(JSON.stringify(base.defaultZones)) as FlyerZones
    zones.templateSlug = template.slug
    zones.style_json = undefined
    removeSavedPriceBadgeColor(zones)

    const result = resolveFlyerSurfacePalette(zones, template)

    expect(result.priceBadgeBackground).toBe("#C61515")
    expect(result.gridBackground).not.toBe("#C61515")
    expect(result.footerBackground).not.toBe("#C61515")
  })

  it("lets an explicit template price badge color win over the retail red fallback", () => {
    const base = templateFor("daily-staples-super-sale")
    const template: TemplateDefinition = {
      ...base,
      slug: "explicit-template-price-badge",
      style: {
        ...DEFAULT_RETAIL_PALETTE,
        price_badge_color: "#7C3AED",
      },
      style_json: undefined,
    }
    const zones = JSON.parse(JSON.stringify(base.defaultZones)) as FlyerZones
    zones.templateSlug = template.slug
    zones.style_json = undefined
    removeSavedPriceBadgeColor(zones)

    expect(resolveFlyerSurfacePalette(zones, template).priceBadgeBackground).toBe("#7C3AED")
  })

  it("lets an explicit flyer price badge color win over the retail red fallback", () => {
    const zones = zonesFor("daily-staples-super-sale")
    zones.pricing_settings = {
      ...zones.pricing_settings!,
      price_badge_color: "#EA580C",
    }
    zones.productGrid.priceBadgeColor = "#EA580C"

    expect(resolveFlyerSurfacePalette(zones).priceBadgeBackground).toBe("#EA580C")
  })

  it("routes hero/custom card support colors to the product name background, not the full card", () => {
    const zones = zonesFor("weekend-big-deals")
    zones.style_json = {
      palette_custom: {
        cardBackground: "#7C3AED",
      },
    }
    zones.productGrid.cardBackground = "#FFFFFF"
    zones.productGrid.globalCardBackground = undefined

    const result = resolveFlyerSurfacePalette(zones)

    expect(result.cardBackground).toBe("#FFFFFF")
    expect(result.productNameBackground).toBe("#7C3AED")
  })
})
