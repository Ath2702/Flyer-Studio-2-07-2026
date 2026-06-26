import { beforeEach, describe, expect, it } from "vitest"

import { getAllTemplates, getTemplateBySlug, sampleTemplates } from "@/lib/sample-templates"
import { DEFAULT_PRODUCT_IMAGE_SCALE } from "@/lib/product-controls"

describe("sample templates", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("defaults new flyer grids to the shared 125% product image scale", () => {
    // New/default flyer grids open at DEFAULT_PRODUCT_IMAGE_SCALE (1.25). Every
    // read-path (grid render, Edit Product preview, scale sliders) falls back to
    // the same constant so a product never renders at a size different from its
    // editor. Existing saved flyers keep their own persisted value.
    sampleTemplates.forEach((template) => {
      expect(template.defaultZones.productGrid.imageScale).toBe(DEFAULT_PRODUCT_IMAGE_SCALE)
    })
  })

  it("ships client-ready local hero templates first with Pollinations fallbacks", () => {
    const clientSlugs = [
      "weekend-big-deals",
      "monsoon-mega-savings",
      "fresh-fruits-veggies-fest",
      "dairy-breakfast-saver",
      "kitchen-essentials-stock-up",
      "festive-grocery-bonanza",
      "household-value-days",
      "daily-staples-super-sale",
      "healthy-living-deals",
    ]

    expect(sampleTemplates).toHaveLength(34)
    expect(sampleTemplates.slice(0, 9).map((template) => template.slug)).toEqual(clientSlugs)
    expect(new Set(sampleTemplates.map((template) => template.slug)).size).toBe(sampleTemplates.length)

    sampleTemplates.slice(0, 9).forEach((template, index) => {
      const expectedHeroUrl = `/templates/hero/${template.slug}.png`
      expect(template.sort_order).toBe(index)
      expect(template.hero_image_url).toBe(expectedHeroUrl)
      expect(template.preview_image_url).toBe(expectedHeroUrl)
      expect(template.defaultZones.hero.backgroundImage).toBe(expectedHeroUrl)
      expect(template.supportedLanguages).toEqual(["en", "mr"])
      expect(template.defaultCopy.mr).toBeDefined()
      expect(template.hero_source).toMatchObject({
        kind: "local",
        slug: template.slug,
      })
      const fallback = template.hero_source?.kind === "local" ? template.hero_source.fallback : undefined
      expect(fallback?.kind).toBe("pollinations")
      expect(fallback?.seed).toEqual(expect.any(Number))
      expect(template.color_palette.primary).toMatch(/^#[0-9A-F]{6}$/i)
      expect(template.color_palette.accent).toMatch(/^#[0-9A-F]{6}$/i)
    })

    // Templates 0-21 are client templates with local hero PNGs; the rest are Pollinations seeds.
    for (const template of sampleTemplates.slice(22)) {
      expect(template.sort_order).toBeGreaterThanOrEqual(22)
      expect(template.hero_source?.kind).toBe("pollinations")
      expect(template.hero_image_url).toContain("https://image.pollinations.ai/prompt/")
      expect(template.hero_image_url).toContain("width=1200")
      expect(template.hero_image_url).toContain("height=600")
    }
  })

  it("uses dense print-flyer defaults for A4 product grids and footer strips", () => {
    const weekend = getTemplateBySlug("weekend-big-deals")
    const monsoon = getTemplateBySlug("monsoon-mega-savings")

    expect(weekend?.defaultZones.hero.backgroundImage).toBe("/templates/hero/weekend-big-deals.png")
    expect(weekend?.hero_mode).toBe("designed_image")
    expect(weekend?.show_logo_placeholder).toBe(true)
    expect(weekend?.show_headline_overlay).toBe(false)
    expect(weekend?.show_subheadline_overlay).toBe(false)
    expect(weekend?.show_date_badge).toBe(false)
    expect(weekend?.defaultZones.hero.hero_mode).toBe("designed_image")
    expect(weekend?.defaultZones.hero.show_headline_overlay).toBe(false)
    expect(weekend?.defaultZones.hero.show_subheadline_overlay).toBe(false)
    expect(weekend?.defaultZones.hero.show_date_badge).toBe(false)
    expect(weekend?.defaultZones.productGrid.columns).toBe(5)
    expect(weekend?.defaultZones.productGrid.cardSpacing).toBeLessThanOrEqual(4)
    expect(weekend?.defaultZones.productGrid.cardRadius).toBeGreaterThanOrEqual(8)
    expect(weekend?.defaultZones.productGrid.priceBadgeColor).toBe("#ED1648")
    expect(weekend?.style.price_badge_color).toBe("#ED1648")
    expect(weekend?.defaultZones.productGrid.productAreaBackground).toBe("#FFF8E1")
    expect(weekend?.defaultZones.productGrid.gridBorderColor).toBe("#EAB308")
    expect(weekend?.defaultZones.footer.backgroundColor).toBe("#7A120F")
    expect(weekend?.defaultZones.footer.accentColor).toBe("#FFD700")

    expect(monsoon?.defaultZones.productGrid.columns).toBe(5)
    expect(monsoon?.defaultZones.productGrid.productCount).toBe(15)
    expect(monsoon?.style.grid_bg).toBe("#F0F9FF")
    expect(monsoon?.defaultZones.footer.backgroundColor).toBe("#14532D")
  })

  it("keeps designed-image template overlays off by default", () => {
    const designedTemplates = sampleTemplates.filter((template) => template.hero_mode === "designed_image")

    expect(designedTemplates.length).toBeGreaterThan(0)
    for (const template of designedTemplates) {
      expect(template.show_headline_overlay).toBe(false)
      expect(template.show_subheadline_overlay).toBe(false)
      expect(template.show_date_badge).toBe(false)
      expect(template.defaultZones.hero.show_headline_overlay).toBe(false)
      expect(template.defaultZones.hero.show_subheadline_overlay).toBe(false)
      expect(template.defaultZones.hero.show_date_badge).toBe(false)
      expect(template.defaultZones.hero.dateBadgeVisible).toBe(false)
      expect(template.defaultZones.hero.date_container?.enabled).toBe(false)
    }
  })

  it("merges AI-generated templates from localStorage ahead of built-ins", () => {
    localStorage.setItem(
      "ai_templates",
      JSON.stringify([
        {
          slug: "diwali-sale",
          name: "Diwali Sale",
          description: "Festive grocery offers.",
          title: "DIWALI SALE",
          subtitle: "Lights, sweets, and savings",
          category: "festival",
          tags: ["diwali", "festival"],
          badges: ["new"],
          product_slots: 6,
          primary_color: "#9C1C1C",
          accent_color: "#F2A40D",
          hero_image_url: "https://image.pollinations.ai/prompt/diwali?width=1200&height=600",
        },
      ])
    )

    const [first] = getAllTemplates()

    expect(first.slug).toBe("diwali-sale")
    expect(first.is_ai).toBe(true)
    expect(getTemplateBySlug("diwali-sale")?.title).toBe("DIWALI SALE")
  })
})
