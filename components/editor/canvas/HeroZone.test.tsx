import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { createElement } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { HeroZone } from "@/components/editor/canvas/HeroZone"
import { assembleAIFlyer } from "@/lib/ai-lab/assemble-flyer"
import type { AILabGenerationResult, AILabInputs } from "@/lib/ai-lab/types"
import type { BasketWithItems } from "@/lib/baskets"
import { useEditorStore } from "@/lib/editor-store"
import { AI_TEMPLATES_KEY, BROKEN_TEMPLATE_IMAGE_URLS_KEY, sampleTemplates, SUPABASE_TEMPLATES_CACHE_KEY } from "@/lib/sample-templates"
import { saveStoreProfile, STORE_PROFILE_KEY, type StoreProfile } from "@/lib/store-profile"
import { resolveHeroFallbackUrl } from "@/lib/template-assets"

function localWeekendZones() {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
  zones.templateSlug = "weekend-big-deals"
  zones.hero.backgroundImage = "/templates/hero/weekend-big-deals.png"
  return zones
}

const aiLabInputs: AILabInputs = {
  basket_id: "basket-1",
  language: "en",
  paper_size: "A4",
}

const aiLabResult: AILabGenerationResult = {
  hero_image_url: "data:image/png;base64,ai-hero",
  offer_headline: "HOLI BISCUIT DHAMAKA",
  offer_subheadline: "Colourful snacks for every family",
  offer_date_text: "Valid 14-16 Jun 2026",
  primary_color: "#E53935",
  accent_color: "#FFD600",
  card_background_color: "#FFF7ED",
  product_area_background: "#FDE68A",
  footer_background_color: "#7F1D1D",
  footer_text_color: "#FFFFFF",
  price_badge_color: "#DC2626",
  offer_badge_color: "#16A34A",
  recommended_layout: "uniform-grid",
}

const aiLabBasket: BasketWithItems = {
  id: "basket-1",
  store_id: "store-1",
  name: "busicuit",
  created_at: "2026-06-14T00:00:00.000Z",
  preview_image_url: null,
  items: [
    {
      id: "item-1",
      basket_id: "basket-1",
      position: 0,
      product_name: "Biscuit Pack",
      price: 10,
      mrp: 20,
      unit: "1 pc",
      image_url: "https://example.com/biscuit.png",
      image_bank_id: null,
    },
  ],
}

const aiLabStore: StoreProfile = {
  name: "City Fresh Mart",
  logo_url: "",
  whatsapp_number: "+91 9876543210",
  phone: "+91 9999999999",
  address: "MG Road",
  city: "Pune",
  primary_color: "#ED1648",
  accent_color: "#FFD700",
  default_paper_size: "A4",
  default_language: "en",
  price_code: "MRP",
  currency: "INR",
  currency_symbol: "Rs",
  country_code: "IN",
  disclaimer: "Offers valid while stocks last.",
}

describe("HeroZone", () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.removeItem(STORE_PROFILE_KEY)
    useEditorStore.getState().init("hero-zone-test", localWeekendZones())
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("swaps a missing local hero image to the configured hero fallback", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const { container } = render(createElement(HeroZone))

    const image = container.querySelector('[data-testid="hero-image"]') as HTMLImageElement | null
    expect(image).not.toBeNull()

    fireEvent.error(image!)

    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining("weekend-big-deals"))
    await waitFor(() => {
      expect(screen.getByTestId("hero-image")).toHaveAttribute(
        "src",
        resolveHeroFallbackUrl(sampleTemplates[0].hero_source)
      )
    })
  })

  it("falls back from an invalid Supabase hero URL to the Supabase preview image", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const zones = localWeekendZones()
    zones.hero.backgroundImage = "https://proj.supabase.co/storage/v1/object/public/header-images/weekend-big-deals.png"
    localStorage.setItem(
      SUPABASE_TEMPLATES_CACHE_KEY,
      JSON.stringify([
        {
          slug: "weekend-big-deals",
          name: "Weekend Big Deals",
          hero_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/weekend-big-deals.png",
          preview_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/template-weekend-big-deals-grocery-v2.jpg",
        },
      ])
    )
    useEditorStore.getState().init("supabase-preview-fallback-test", zones)

    render(createElement(HeroZone))

    fireEvent.error(screen.getByTestId("hero-image"))

    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining("trying Supabase preview image"))
    // The chosen full-res hero is carried in data-export-src (used for export);
    // the visible src is a resized editor render derived from it.
    expect(screen.getByTestId("hero-image")).toHaveAttribute(
      "data-export-src",
      "https://proj.supabase.co/storage/v1/object/public/header-images/template-weekend-big-deals-grocery-v2.jpg"
    )
    expect(JSON.parse(localStorage.getItem(BROKEN_TEMPLATE_IMAGE_URLS_KEY) ?? "[]")).toEqual([
      expect.objectContaining({
        slug: "weekend-big-deals",
        url: "https://proj.supabase.co/storage/v1/object/public/header-images/weekend-big-deals.png",
        reason: "editor-hero-image-error",
      }),
    ])
  })

  it("falls back from a broken Supabase-only hero URL to generated artwork instead of gradient", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const heroUrl = "https://proj.supabase.co/storage/v1/object/public/header-images/beauty-hygiene-flash-deals.png"
    localStorage.setItem(
      SUPABASE_TEMPLATES_CACHE_KEY,
      JSON.stringify([
        {
          slug: "beauty-hygiene-flash-deals",
          name: "Beauty & Hygiene Flash Deals",
          description: "Personal care offers",
          hero_image_url: heroUrl,
          preview_image_url: heroUrl,
          is_published: true,
        },
      ])
    )
    const zones = localWeekendZones()
    zones.templateSlug = "beauty-hygiene-flash-deals"
    zones.hero.backgroundImage = heroUrl
    useEditorStore.getState().init("supabase-only-generated-fallback-test", zones)

    render(createElement(HeroZone))

    fireEvent.error(screen.getByTestId("hero-image"))

    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining("falling back to Pollinations"))
    await waitFor(() => {
      expect(screen.getByTestId("hero-image").getAttribute("src")).toContain("https://image.pollinations.ai/prompt/")
    })
  })

  it("renders the cached selected Supabase hero before the local template hero", () => {
    localStorage.setItem(
      SUPABASE_TEMPLATES_CACHE_KEY,
      JSON.stringify([
        {
          slug: "weekend-big-deals",
          hero_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/weekend-big-deals-v2.png",
          is_published: true,
        },
      ])
    )
    const zones = localWeekendZones()
    zones.hero.backgroundImage = "/templates/hero/weekend-big-deals.png"
    useEditorStore.getState().init("supabase-hero-priority-test", zones)

    render(createElement(HeroZone))

    expect(screen.getByTestId("hero-image")).toHaveAttribute(
      "data-export-src",
      "https://proj.supabase.co/storage/v1/object/public/header-images/weekend-big-deals-v2.png"
    )
  })

  it("does not render headline or subheadline overlays for designed hero images", () => {
    const zones = localWeekendZones()
    zones.hero.hero_mode = "designed_image"
    zones.hero.show_headline_overlay = false
    zones.hero.show_subheadline_overlay = false
    zones.hero.show_date_badge = false
    useEditorStore.getState().init("designed-hero-test", zones)

    const { queryByTestId } = render(createElement(HeroZone))

    expect(queryByTestId("hero-headline")).toBeNull()
    expect(queryByTestId("hero-subheadline")).toBeNull()
    expect(queryByTestId("hero-offer-date")).toBeNull()
  })

  it("shows editor-only natural hero resolution metadata after the hero image loads", () => {
    render(createElement(HeroZone))

    const image = screen.getByTestId("hero-image") as HTMLImageElement
    Object.defineProperty(image, "naturalWidth", { configurable: true, value: 3840 })
    Object.defineProperty(image, "naturalHeight", { configurable: true, value: 2160 })
    fireEvent.load(image)

    const label = screen.getByTestId("hero-resolution-label")
    expect(label).toHaveTextContent("3840 × 2160 px")
    expect(label).toHaveAttribute("data-editor-only", "true")
    expect(label).toHaveAttribute("data-export-ignore", "true")
    expect(label).toHaveClass("editor-chrome")
    expect(screen.queryByTestId("hero-resolution-selected-chip")).toBeNull()

    fireEvent.click(screen.getByTestId("zone-hero"))

    const selectedChip = screen.getByTestId("hero-resolution-selected-chip")
    expect(selectedChip).toHaveTextContent("Hero image: 3840 × 2160 px")
    expect(selectedChip).toHaveAttribute("data-editor-only", "true")
    expect(selectedChip).toHaveAttribute("data-export-ignore", "true")
    expect(selectedChip).toHaveClass("editor-chrome")
  })

  it("does not draw selected hero chrome over the product-grid seam", () => {
    render(createElement(HeroZone))

    fireEvent.click(screen.getByTestId("zone-hero"))

    expect(screen.getByTestId("selection-outline")).toHaveClass("border-b-0")
  })

  it("renders the date badge from the resolved saved flyer palette", () => {
    localStorage.setItem(
      AI_TEMPLATES_KEY,
      JSON.stringify([
        {
          slug: "auto-date-palette",
          name: "Auto Date Palette",
          description: "Saved palette test template.",
          hero_image_url: "/templates/hero/weekend-big-deals.png",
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
          },
        },
      ])
    )
    const zones = localWeekendZones()
    zones.templateSlug = "auto-date-palette"
    zones.hero.hero_mode = "editable_overlay"
    zones.hero.show_date_badge = true
    zones.hero.dateBadgeVisible = true
    zones.hero.offerDate = "Valid today"
    zones.hero.date_container = {
      enabled: true,
      text: "Valid today",
      position: "bottom-center",
      background_color: "#ED1648",
      text_color: "#FFFFFF",
      radius: 999,
      opacity: 1,
      font_size: 16,
    }
    useEditorStore.getState().init("saved-palette-date-badge-test", zones)

    render(createElement(HeroZone))

    expect(screen.getByTestId("hero-offer-date")).toHaveStyle({
      background: "#22C55E",
      color: "#052E16",
    })
  })

  it("lets an explicit date badge color override beat the resolved palette", () => {
    localStorage.setItem(
      AI_TEMPLATES_KEY,
      JSON.stringify([
        {
          slug: "auto-date-palette-override",
          name: "Auto Date Palette Override",
          description: "Saved palette override test template.",
          hero_image_url: "/templates/hero/weekend-big-deals.png",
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
          },
        },
      ])
    )
    const zones = localWeekendZones()
    zones.templateSlug = "auto-date-palette-override"
    zones.hero.hero_mode = "editable_overlay"
    zones.hero.show_date_badge = true
    zones.hero.dateBadgeVisible = true
    zones.hero.offerDate = "Valid today"
    zones.hero.date_container = {
      enabled: true,
      text: "Valid today",
      position: "bottom-center",
      background_color: "#ED1648",
      text_color: "#FFFFFF",
      radius: 999,
      opacity: 1,
      font_size: 16,
      background_color_override: true,
      text_color_override: true,
    }
    useEditorStore.getState().init("saved-palette-date-badge-override-test", zones)

    render(createElement(HeroZone))

    expect(screen.getByTestId("hero-offer-date")).toHaveStyle({
      background: "#ED1648",
      color: "#FFFFFF",
    })
  })

  it("does not render duplicate app text over an assembled AI designed hero", () => {
    const { zones } = assembleAIFlyer(aiLabResult, aiLabInputs, aiLabBasket, aiLabStore)
    useEditorStore.getState().init("ai-designed-hero-no-duplicates-test", zones)

    const { queryByTestId } = render(createElement(HeroZone))

    expect(screen.getByTestId("hero-image")).toHaveAttribute("src", aiLabResult.hero_image_url)
    expect(queryByTestId("hero-headline")).toBeNull()
    expect(queryByTestId("hero-subheadline")).toBeNull()
    expect(queryByTestId("hero-offer-date")).toBeNull()
  })

  it("renders an assembled AI designed hero even when optional copy fields are missing", () => {
    const sparseResult: AILabGenerationResult = {
      ...aiLabResult,
      offer_subheadline: undefined as unknown as string,
      offer_date_text: undefined as unknown as string,
    }
    const { zones } = assembleAIFlyer(sparseResult, aiLabInputs, aiLabBasket, aiLabStore)
    useEditorStore.getState().init("ai-designed-hero-sparse-copy-test", zones)

    const { queryByTestId } = render(createElement(HeroZone))

    expect(screen.getByTestId("hero-image")).toHaveAttribute("src", aiLabResult.hero_image_url)
    expect(queryByTestId("hero-headline")).toBeNull()
    expect(queryByTestId("hero-subheadline")).toBeNull()
    expect(queryByTestId("hero-offer-date")).toBeNull()
  })

  it("uses a full-bleed safe cover by default for designed hero images", () => {
    const zones = localWeekendZones()
    zones.hero.hero_mode = "designed_image"
    delete zones.hero.hero_image_fit
    zones.hero.hero_image_scale = 150
    delete zones.hero.hero_image_offset_y
    useEditorStore.getState().init("designed-hero-safe-cover-test", zones)

    render(createElement(HeroZone))

    const image = screen.getByTestId("hero-image")

    expect(image).toHaveStyle({
      objectFit: "cover",
      objectPosition: "50% 10%",
      transform: "scale(1.5)",
    })
    expect(screen.queryByTestId("hero-image-backdrop")).toBeNull()
  })

  it("keeps designed hero images full-bleed when a stale fit value is present", () => {
    const zones = localWeekendZones()
    zones.hero.hero_mode = "designed_image"
    zones.hero.hero_image_fit = "fit"
    zones.hero.hero_image_scale = 100
    zones.hero.hero_image_offset_y = -80
    useEditorStore.getState().init("designed-hero-stale-fit-fullbleed-test", zones)

    render(createElement(HeroZone))

    expect(screen.getByTestId("hero-image")).toHaveStyle({
      objectFit: "cover",
      objectPosition: "50% 10%",
      transform: "scale(1)",
    })
    expect(screen.queryByTestId("hero-image-backdrop")).toBeNull()
  })

  it("honors intentional crop controls for designed hero images", () => {
    const zones = localWeekendZones()
    zones.hero.hero_mode = "designed_image"
    zones.hero.hero_image_fit = "crop"
    zones.hero.hero_image_scale = 130
    zones.hero.hero_image_offset_y = -20
    useEditorStore.getState().init("designed-hero-intentional-crop-test", zones)

    render(createElement(HeroZone))

    expect(screen.getByTestId("hero-image")).toHaveStyle({
      objectFit: "cover",
      objectPosition: "50% 40%",
      transform: "scale(1.3)",
    })
  })

  it("keeps a cleared editable headline from falling back to template copy", () => {
    const zones = localWeekendZones()
    zones.hero.hero_mode = "editable_overlay"
    zones.hero.show_headline_overlay = true
    zones.copyOverrides = { "en:hero.headline": "" }
    useEditorStore.getState().init("cleared-headline-test", zones)

    const { queryByTestId } = render(createElement(HeroZone))

    expect(queryByTestId("hero-headline")).toBeNull()
  })

  it("renders editable overlay font styles for preview and export capture", () => {
    const zones = localWeekendZones()
    zones.hero.hero_mode = "editable_overlay"
    zones.hero.show_headline_overlay = true
    zones.hero.show_subheadline_overlay = true
    zones.hero.textFontFamily = "Poppins"
    zones.hero.textFontWeight = "700"
    zones.hero.textColor = "#123456"
    zones.hero.textAlign = "center"
    zones.hero.textLetterSpacing = 4
    zones.hero.textShadow = false
    useEditorStore.getState().init("hero-text-style-test", zones)

    render(createElement(HeroZone))

    const headline = screen.getByTestId("hero-headline")
    expect(headline).toHaveStyle({ color: "#123456" })
    expect(headline.style.fontFamily).toBe("Poppins, var(--font-geist-sans), Arial, sans-serif")
    expect(headline.style.fontWeight).toBe("700")
    expect(headline.style.letterSpacing).toBe("4px")
    expect(headline.style.textAlign).toBe("center")
    expect(headline.style.textShadow).toBe("none")
  })

  it("places the logo in a top-left safe-zone badge with flyer override priority", () => {
    saveStoreProfile({ logo_url: "/uploads/profile-logo.png" })
    const zones = localWeekendZones()
    zones.hero.show_logo_placeholder = true
    zones.hero.logoPosition = "top-left"
    zones.hero.logoSize = "medium"
    ;(zones as typeof zones & { store_overrides: { logo_url: string } }).store_overrides = { logo_url: "/uploads/flyer-logo.png" }
    useEditorStore.getState().init("hero-logo-test", zones)

    const { container } = render(createElement(HeroZone))
    const badge = screen.getByTestId("hero-logo-badge")
    const image = container.querySelector('img[alt="Store logo"]')

    expect(badge).toHaveAttribute("data-position", "top-left")
    expect(badge).toHaveClass("left-6", "top-6")
    expect(image).toHaveAttribute("src", "/uploads/flyer-logo.png")
    expect(image).toHaveClass("object-contain")
  })

  it("uses custom square-control logo coordinates when present", () => {
    saveStoreProfile({ logo_url: "/uploads/profile-logo.png" })
    const zones = localWeekendZones()
    zones.hero.show_logo_placeholder = true
    zones.hero.logo_position_xy = { x: 72, y: 18 }
    useEditorStore.getState().init("hero-logo-xy-test", zones)

    render(createElement(HeroZone))

    expect(screen.getByTestId("hero-logo-badge")).toHaveStyle({
      left: "72%",
      top: "18%",
      transform: "translate(-72%, -18%)",
    })
  })

  it("keeps a broken hero logo on a stable placeholder after one image error", () => {
    saveStoreProfile({ logo_url: "/uploads/missing-logo.png" })
    const zones = localWeekendZones()
    zones.hero.show_logo_placeholder = true
    useEditorStore.getState().init("hero-logo-broken-test", zones)

    const { container } = render(createElement(HeroZone))
    const image = container.querySelector('img[alt="Store logo"]') as HTMLImageElement
    expect(image).toHaveAttribute("src", "/uploads/missing-logo.png")

    fireEvent.error(image)

    expect(container.querySelector('img[alt="Store logo"]')).toBeNull()
    expect(screen.getByTestId("logo-badge")).toHaveTextContent("Logo")

    useEditorStore.getState().updateZonesPreview((oldZones) => ({ ...oldZones }))

    expect(container.querySelector('img[alt="Store logo"]')).toBeNull()
    expect(screen.getByTestId("logo-badge")).toHaveTextContent("Logo")
  })
})
