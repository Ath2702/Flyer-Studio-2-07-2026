import { describe, expect, it } from "vitest"

import { contrastRatio, hexToRgb, hueOf } from "@/lib/palette/contrast"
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
      priceBadgeBackground: "#B91C1C",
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
      priceBadgeBackground: "#1D4ED8",
      priceBadgeText: "#FFFFFF",
    })
  })

  it("preserves explicit grid and footer color overrides", () => {
    const zones = zonesFor("weekend-big-deals")
    zones.productGrid.productAreaBackground = "#ECFDF5"
    zones.productGrid.gridBorderColor = "#84CC16"
    zones.footer.backgroundColor = "#134E4A"
    zones.footer.textColor = "#FFFFFF"
    zones.footer.accentColor = "#FDE68A"

    expect(resolveFlyerSurfacePalette(zones)).toMatchObject({
      gridBackground: "#ECFDF5",
      gridGutter: "#ECFDF5",
      gridBorder: "#84CC16",
      footerBackground: "#134E4A",
      footerText: "#FFFFFF",
      footerAccent: "#FDE68A",
    })
  })

  it("uses style_json.palette_custom for blue/teal hygiene palettes instead of retail red/yellow", () => {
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

    const result = resolveFlyerSurfacePalette(zones, template)

    expect(result).toMatchObject({
      gridBackground: "#0B534D",
      gridBorder: "#22C55E",
      footerBackground: "#0E7490",
      footerAccent: "#6FD996",
      priceBadgeBackground: "#0F766E",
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
      cardBackground: "#F0FDFA",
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

  it("uses warm grocery color_palette values instead of default retail red for staples templates", () => {
    const result = resolveFlyerSurfacePalette(zonesFor("daily-staples-super-sale"))

    expect(result).toMatchObject({
      heroDominant: "#FB8C00",
      gridBackground: "#B06200",
      gridBorder: "#FBC02D",
      footerBackground: "#9A3412",
      priceBadgeBackground: "#FB8C00",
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
      priceBadgeBackground: "#0288D1",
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
})
