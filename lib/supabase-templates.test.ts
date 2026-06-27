import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  getTemplateBySlug,
  getTemplates,
  getCustomerCardImageCandidates,
  getTemplateVisibilityDiagnostics,
  isKnownGoodCardImage,
  isLongCacheSafeTemplatePreviewUrl,
  normalizeSupabaseTemplate,
  readCachedSupabaseTemplateHeroUrl,
  readCachedSupabaseTemplatePreviewUrl,
  SUPABASE_TEMPLATES_CACHE_KEY,
} from "@/lib/sample-templates"

const SUPABASE_HERO = "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/public/header-images/Beauty%20&%20hygiene%20flash%20deals%20sale.png"

function seedSupabase(rows: Array<Record<string, unknown>>) {
  localStorage.setItem(SUPABASE_TEMPLATES_CACHE_KEY, JSON.stringify(rows))
}

describe("Supabase-backed templates", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("falls back to header-images/<slug>.png when the row has no hero/preview url", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://proj.supabase.co")
    const expected = "https://proj.supabase.co/storage/v1/object/public/header-images/weekly-fresh-deal.png"
    const t = normalizeSupabaseTemplate({ slug: "weekly-fresh-deal", name: "Weekly Fresh", is_active: true, is_published: true })
    expect(t?.hero_image_url).toBe(expected)
    expect(t?.preview_image_url).toBe(expected)
    expect(t?.defaultZones.hero.backgroundImage).toBe(expected)
  })

  it("normalizes a row with separate preview and hero URLs", () => {
    const withPreview = normalizeSupabaseTemplate({
      slug: "beauty-hygiene-flash-deals",
      name: "Weekend Big Deals",
      hero_image_url: SUPABASE_HERO,
      preview_image_url: "https://example.com/preview.png",
    })
    expect(withPreview?.preview_image_url).toBe("https://example.com/preview.png")
    expect(withPreview?.hero_image_url).toBe(SUPABASE_HERO)

    const heroOnly = normalizeSupabaseTemplate({ slug: "x", name: "X", hero_image_url: SUPABASE_HERO })
    expect(heroOnly?.preview_image_url).toBe(SUPABASE_HERO)
  })

  it("keeps cached template preview and editor/export hero roles separate", () => {
    seedSupabase([
      {
        slug: "role-split",
        hero_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/role-split.png",
        preview_image_url: "https://proj.supabase.co/storage/v1/object/public/template-previews/role-split/role-split-a1b2c3d4.webp",
      },
    ])

    expect(readCachedSupabaseTemplatePreviewUrl("role-split")).toBe(
      "https://proj.supabase.co/storage/v1/object/public/template-previews/role-split/role-split-a1b2c3d4.webp"
    )
    expect(readCachedSupabaseTemplateHeroUrl("role-split")).toBe(
      "https://proj.supabase.co/storage/v1/object/public/header-images/role-split.png"
    )
  })

  it("uses Supabase preview_image_url as the editor hero when hero_image_url is missing", () => {
    const previewOnlyUrl = "https://example.com/supabase-v2-preview-only.png"
    const template = normalizeSupabaseTemplate({
      slug: "weekend-big-deals",
      name: "Weekend Big Deals",
      preview_image_url: previewOnlyUrl,
    })

    expect(template?.preview_image_url).toBe(previewOnlyUrl)
    expect(template?.hero_image_url).toBe(previewOnlyUrl)
    expect(template?.defaultZones.hero.backgroundImage).toBe(previewOnlyUrl)
  })

  it("returns null without a usable hero url and falls back to the local base", () => {
    expect(normalizeSupabaseTemplate({ slug: "no-image-template", name: "x" })).toBeNull()
    const base = getTemplateBySlug("weekend-big-deals")!
    const merged = normalizeSupabaseTemplate({ slug: "weekend-big-deals", description: "new desc" }, base)
    // No hero on the row, no hero override -> uses local base hero, keeps it working.
    expect(merged?.hero_image_url).toBe(base.hero_image_url)
    expect(merged?.description).toBe("new desc")
  })

  it("uses local customer thumbnails while preserving Supabase row images for editor opens", () => {
    seedSupabase([{ slug: "weekend-big-deals", hero_image_url: SUPABASE_HERO, preview_image_url: SUPABASE_HERO }])

    const card = getTemplates({ language: "en" }).find((t) => t.slug === "weekend-big-deals")
    expect(card?.preview_image_url).toBe(SUPABASE_HERO)
    expect(card?.hero_image_url).toBe(SUPABASE_HERO)
    expect(card?.is_supabase).toBe(true)
    expect(card ? isKnownGoodCardImage(card.preview_image_url) : false).toBe(true)
    expect(card?.hero_source?.kind).toBe("local")

    // Editor path: getTemplateBySlug -> createDemoFlyer reads hero_image_url + defaultZones hero.
    const opened = getTemplateBySlug("weekend-big-deals")
    expect(opened?.hero_image_url).toBe(SUPABASE_HERO)
    expect(opened?.defaultZones.hero.backgroundImage).toBe(SUPABASE_HERO)
  })

  it("uses local base images and filters image-less rows when Supabase rows omit image URLs", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "")
    seedSupabase([
      { slug: "weekend-big-deals", name: "Weekend Big Deals" },
      { slug: "refresh-your-cart", name: "Refresh Your Cart" },
      { slug: "one-grab-many-smiles", name: "One Grab Many Smiles" },
    ])

    const bySlug = new Map(getTemplates({ language: "en" }).map((template) => [template.slug, template]))
    expect(bySlug.get("weekend-big-deals")?.preview_image_url).toBe("/templates/hero/weekend-big-deals.png")
    expect(bySlug.get("weekend-big-deals")?.defaultZones.hero.backgroundImage).toBe("/templates/hero/weekend-big-deals.png")
    expect(bySlug.has("refresh-your-cart")).toBe(false)
    expect(bySlug.has("one-grab-many-smiles")).toBe(false)
  })

  it("uses the header-images slug convention before local card images for Supabase-backed rows", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://proj.supabase.co")
    seedSupabase([{ slug: "weekend-big-deals", name: "Weekend Big Deals", is_published: true }])

    const card = getTemplates({ language: "en" }).find((t) => t.slug === "weekend-big-deals")

    expect(card).toBeDefined()
    expect(card ? getCustomerCardImageCandidates(card)[0] : null).toBe(
      "https://proj.supabase.co/storage/v1/object/public/header-images/weekend-big-deals.png"
    )
  })

  it("shows Supabase-only templates when they have valid-looking public image URLs", () => {
    seedSupabase([{ slug: "brand-new-supabase-deal", name: "Brand New", hero_image_url: SUPABASE_HERO }])
    const all = getTemplates({ language: "all" })
    const newTemplate = all.find((t) => t.slug === "brand-new-supabase-deal")
    expect(newTemplate?.hero_image_url).toBe(SUPABASE_HERO)
    expect(newTemplate?.preview_image_url).toBe(SUPABASE_HERO)
    expect(newTemplate?.is_supabase).toBe(true)
    expect(newTemplate?.hero_source?.kind).toBe("pollinations")
    // Editor lookup still resolves local slugs (existing flyers / deep links).
    expect(getTemplateBySlug("weekend-big-deals")?.slug).toBe("weekend-big-deals")
  })

  it("derives Marathi Supabase card variants from *_mr columns", () => {
    const heroEn = "https://proj.supabase.co/storage/v1/object/public/header-images/fresh-marathi-sale.png"
    const heroMr = "https://proj.supabase.co/storage/v1/object/public/header-images-mr/fresh-marathi-sale.png"
    seedSupabase([{
      slug: "fresh-marathi-sale",
      name: "Fresh Sale",
      name_mr: "ताजी बचत",
      description: "Fresh supermarket offers.",
      description_mr: "ताज्या ऑफर्स.",
      hero_image_url: heroEn,
      hero_image_url_mr: heroMr,
      is_published: true,
    }])

    const marathi = getTemplates({ language: "mr" }).find((template) => template.slug === "fresh-marathi-sale-mr")

    expect(marathi).toMatchObject({
      slug: "fresh-marathi-sale-mr",
      name: "ताजी बचत",
      description: "ताज्या ऑफर्स.",
      language: "mr",
      template_group_key: "fresh-marathi-sale",
      hero_image_url: heroMr,
      preview_image_url: heroMr,
      is_supabase: true,
    })
    expect(marathi?.defaultZones.hero.backgroundImage).toBe(heroMr)
  })

  it("orders Supabase imports by sort_order after merging local-backed rows", () => {
    seedSupabase([
      {
        slug: "later-supabase-import",
        name: "Later Supabase Import",
        hero_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/later-supabase-import.png",
        sort_order: 50,
        is_published: true,
      },
      {
        slug: "weekend-big-deals",
        name: "Newest Local-Backed Import",
        hero_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/newest-local-backed-import.png",
        sort_order: -900,
        is_published: true,
      },
      {
        slug: "newest-supabase-import",
        name: "Newest Supabase Import",
        hero_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/newest-supabase-import.png",
        sort_order: -899,
        is_published: true,
      },
    ])

    const slugs = getTemplates({ language: "en" }).map((template) => template.slug)

    expect(slugs.slice(0, 2)).toEqual(["weekend-big-deals", "newest-supabase-import"])
    expect(slugs.indexOf("newest-supabase-import")).toBeLessThan(slugs.indexOf("later-supabase-import"))
  })

  it("does not hardcode Supabase browse results to eight templates", () => {
    seedSupabase(
      Array.from({ length: 21 }, (_, index) => ({
        slug: `published-v2-template-${index + 1}`,
        name: `Published V2 Template ${index + 1}`,
        preview_image_url: `https://proj.supabase.co/storage/v1/object/public/header-images/published-v2-template-${index + 1}.png`,
        is_published: true,
      }))
    )

    const all = getTemplates({ language: "en" })

    expect(all.filter((t) => t.is_supabase)).toHaveLength(21)
    expect(all.map((template) => template.slug)).toContain("published-v2-template-21")
  })

  it("hides unpublished cached rows and reports template visibility diagnostics", () => {
    seedSupabase([
      {
        slug: "published-visible",
        name: "Published Visible",
        preview_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/published-visible.png",
        is_published: true,
      },
      {
        slug: "draft-hidden",
        name: "Draft Hidden",
        preview_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/draft-hidden.png",
        is_published: false,
      },
      {
        slug: "image-missing",
        name: "Image Missing",
      },
    ])

    expect(
      getTemplates({ language: "en" })
        .filter((t) => t.is_supabase)
        .map((template) => template.slug)
    ).toEqual(["published-visible"])

    const diagnostics = getTemplateVisibilityDiagnostics({ language: "en" })
    expect(diagnostics.totalTemplatesFetched).toBe(3)
    expect(diagnostics.shownTemplatesCount).toBe(1)
    expect(diagnostics.hiddenTemplatesCount).toBe(2)
    expect(diagnostics.hiddenTemplates).toEqual([
      expect.objectContaining({ slug: "draft-hidden", reason: "not-published" }),
      expect.objectContaining({ slug: "image-missing", reason: "no-valid-image-url" }),
    ])
  })

  it("falls back to local catalog when no Supabase rows are cached", () => {
    const english = getTemplates({ language: "en" })
    expect(english.length).toBeGreaterThan(0)
    expect(english.every((t) => !t.is_supabase)).toBe(true)
  })

  it("never returns a customer card without a known-good image (filters Pollinations blanks)", () => {
    const english = getTemplates({ language: "en" })
    expect(english.every((t) => isKnownGoodCardImage(t.preview_image_url) || isKnownGoodCardImage(t.hero_image_url))).toBe(true)
    // festival-mega-sale ships only a Pollinations hero → must be filtered out.
    expect(english.some((t) => t.slug === "festival-mega-sale")).toBe(false)
    expect(isKnownGoodCardImage("https://image.pollinations.ai/prompt/x")).toBe(false)
    expect(isKnownGoodCardImage("/templates/hero/weekend-big-deals.png")).toBe(true)
    expect(isKnownGoodCardImage(SUPABASE_HERO)).toBe(true)
  })

  it("rejects signed/private template preview URLs and marks only versioned previews as long-cache safe", () => {
    expect(isKnownGoodCardImage("https://proj.supabase.co/storage/v1/object/sign/header-images/template.png?token=secret")).toBe(false)
    expect(isKnownGoodCardImage("https://proj.supabase.co/storage/v1/object/authenticated/store-uploads/user-1/template.png")).toBe(false)
    expect(isKnownGoodCardImage("https://proj.supabase.co/storage/v1/object/public/store-uploads/user-1/template.png")).toBe(false)

    expect(isLongCacheSafeTemplatePreviewUrl("/templates/previews/weekend-big-deals-a1b2c3d4.webp")).toBe(true)
    expect(isLongCacheSafeTemplatePreviewUrl("/templates/hero/weekend-big-deals.png")).toBe(false)
    expect(
      isLongCacheSafeTemplatePreviewUrl("https://proj.supabase.co/storage/v1/object/public/template-previews/weekend/weekend-a1b2c3d4.webp")
    ).toBe(true)
    expect(
      isLongCacheSafeTemplatePreviewUrl("https://proj.supabase.co/storage/v1/object/public/header-images/weekend-big-deals.png")
    ).toBe(false)
  })

  it("ignores the localStorage cache when dynamic=false (server / first-render determinism)", () => {
    seedSupabase([{ slug: "weekend-big-deals", hero_image_url: SUPABASE_HERO, preview_image_url: SUPABASE_HERO }])
    const ssr = getTemplates({ language: "en", dynamic: false })
    expect(ssr.every((t) => !t.is_supabase)).toBe(true)
    expect(ssr.some((t) => t.slug === "weekend-big-deals")).toBe(true)
    // Same call with dynamic=true now reflects Supabase.
    const client = getTemplates({ language: "en", dynamic: true })
    expect(client.some((t) => t.is_supabase && t.slug === "weekend-big-deals")).toBe(true)
  })

  it("filters Supabase templates by campaign type and product category independently", () => {
    seedSupabase([
      {
        slug: "weekend-big-deals",
        name: "Weekend Big Deals",
        hero_image_url: SUPABASE_HERO,
        language: "en",
        campaign_type: "weekend-offer",
        primary_product_category: "general-grocery",
        product_categories: ["general-grocery", "staples", "snacks-namkeen"],
      },
      {
        slug: "kitchen-essentials-stock-up",
        name: "Cooking Oil & Ghee Value Sale",
        hero_image_url: SUPABASE_HERO,
        language: "en",
        campaign_type: "special-offer",
        primary_product_category: "cooking-oil-ghee",
        product_categories: ["cooking-oil-ghee"],
      },
      {
        slug: "healthy-living-deals",
        name: "Beauty & Hygiene Flash Deals",
        hero_image_url: SUPABASE_HERO,
        language: "en",
        campaign_type: "flash-sale",
        primary_product_category: "beauty-personal-care",
        product_categories: ["beauty-personal-care", "bathroom-hygiene"],
      },
      {
        slug: "household-value-days",
        name: "Laundry Power Detergent Deals",
        hero_image_url: SUPABASE_HERO,
        language: "en",
        campaign_type: "special-offer",
        primary_product_category: "laundry-care",
        product_categories: ["laundry-care"],
      },
      {
        slug: "weekend-big-deals-mr",
        name: "Weekend Marathi",
        hero_image_url: SUPABASE_HERO,
        language: "mr",
        campaign_type: "weekend-offer",
        primary_product_category: "general-grocery",
        product_categories: ["general-grocery"],
      },
    ])

    expect(
      getTemplates({ language: "en", campaignType: "weekend-offer" })
        .filter((t) => t.is_supabase)
        .map((t) => t.slug)
    ).toEqual(["weekend-big-deals"])
    expect(
      getTemplates({ language: "en", productCategory: "cooking-oil-ghee" })
        .filter((t) => t.is_supabase)
        .map((t) => t.slug)
    ).toEqual(["kitchen-essentials-stock-up"])
    expect(
      getTemplates({ language: "en", productCategory: "beauty-personal-care" })
        .filter((t) => t.is_supabase)
        .map((t) => t.slug)
    ).toEqual(["healthy-living-deals"])
    expect(
      getTemplates({ language: "en", productCategory: "laundry-care" })
        .filter((t) => t.is_supabase)
        .map((t) => t.slug)
    ).toEqual(["household-value-days"])
    expect(
      getTemplates({ language: "en", search: "oil" })
        .filter((t) => t.is_supabase)
        .map((t) => t.slug)
    ).toEqual(["kitchen-essentials-stock-up"])
  })
})
