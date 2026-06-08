import { beforeEach, describe, expect, it } from "vitest"

import { getAllTemplates, getTemplateBySlug, sampleTemplates } from "@/lib/sample-templates"

describe("sample templates", () => {
  beforeEach(() => {
    localStorage.clear()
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

    expect(sampleTemplates).toHaveLength(19)
    expect(sampleTemplates.slice(0, 9).map((template) => template.slug)).toEqual(clientSlugs)
    expect(new Set(sampleTemplates.map((template) => template.slug)).size).toBe(sampleTemplates.length)

    for (const [index, template] of sampleTemplates.slice(0, 9).entries()) {
      expect(template.sort_order).toBe(index)
      expect(template.hero_image_url).toBe(`/templates/hero/${template.slug}.png`)
      expect(template.preview_image_url).toBe(`/templates/hero/${template.slug}.png`)
      expect(template.defaultZones.hero.backgroundImage).toBe(`/templates/hero/${template.slug}.png`)
      expect(template.supportedLanguages).toEqual(["en", "mr"])
      expect(template.defaultCopy.mr).toBeDefined()
      expect(template.hero_source).toMatchObject({
        kind: "local",
        slug: template.slug,
      })
      expect(template.hero_source?.fallback?.kind).toBe("pollinations")
      expect(template.hero_source?.fallback ? template.hero_source.fallback.seed : undefined).toEqual(expect.any(Number))
      expect(template.color_palette.primary).toMatch(/^#[0-9A-F]{6}$/i)
      expect(template.color_palette.accent).toMatch(/^#[0-9A-F]{6}$/i)
    }

    for (const template of sampleTemplates.slice(9)) {
      expect(template.sort_order).toBeGreaterThanOrEqual(9)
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
    expect(weekend?.defaultZones.productGrid.columns).toBe(5)
    expect(weekend?.defaultZones.productGrid.cardSpacing).toBeLessThanOrEqual(8)
    expect(weekend?.defaultZones.productGrid.cardRadius).toBeLessThanOrEqual(4)
    expect(weekend?.defaultZones.productGrid.priceBadgeColor).toBe("#ED1648")
    expect(weekend?.defaultZones.footer.backgroundColor).toBe("#064E3B")

    expect(monsoon?.defaultZones.productGrid.columns).toBe(5)
    expect(monsoon?.defaultZones.productGrid.productCount).toBe(15)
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
