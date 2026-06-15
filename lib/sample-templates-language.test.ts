import { beforeEach, describe, expect, it } from "vitest"

import { getTemplateBySlug, getTemplates, MARATHI_TEMPLATES } from "@/lib/sample-templates"

describe("template language browse mode", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("defaults to English templates only (known-good images, no blank cards)", () => {
    const english = getTemplates({ language: "en" })
    expect(english.length).toBeGreaterThan(0)
    expect(english.every((template) => (template.language ?? "en") === "en")).toBe(true)
    expect(english.some((template) => template.slug === "weekend-big-deals")).toBe(true)
    // Pollinations-only seed templates (no local PNG) are filtered out — they render blank.
    expect(english.some((template) => template.slug === "festival-mega-sale")).toBe(false)
    expect(getTemplates().every((template) => (template.language ?? "en") === "en")).toBe(true)
  })

  it("returns separate Marathi variants with Marathi hero storage", () => {
    const marathi = getTemplates({ language: "mr" })
    expect(marathi.length).toBe(MARATHI_TEMPLATES.length)
    expect(marathi.length).toBeGreaterThan(0)

    marathi.forEach((template) => {
      expect(template.language).toBe("mr")
      expect(template.language_label).toBe("मराठी")
      expect(template.slug).toMatch(/-mr$/)
      expect(template.template_group_key).toBe(template.slug.replace(/-mr$/, ""))
      expect(template.hero_image_url).toBe(`/templates/hero/mr/${template.template_group_key}.png`)
    })
  })

  it("shows both variants under 'all' with distinct language labels", () => {
    const all = getTemplates({ language: "all" })
    expect(all.some((template) => template.language === "en")).toBe(true)
    expect(all.some((template) => template.language === "mr")).toBe(true)
  })

  it("resolves both English and Marathi slugs in the editor", () => {
    expect(getTemplateBySlug("weekend-big-deals")?.language).toBe("en")

    const marathi = getTemplateBySlug("weekend-big-deals-mr")
    expect(marathi?.language).toBe("mr")
    expect(marathi?.template_group_key).toBe("weekend-big-deals")
    expect(marathi?.defaultCopy.mr).toBeDefined()
    expect(marathi?.name).toBe("वीकेंड स्पेशल ऑफर्स")
  })

  it("filters Marathi templates by search across name and language label", () => {
    const results = getTemplates({ language: "mr", search: "वीकेंड" })
    expect(results.length).toBeGreaterThan(0)
    expect(results.every((template) => template.language === "mr")).toBe(true)
  })
})
