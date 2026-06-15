import { describe, expect, it } from "vitest"

import { assembleAIFlyer } from "@/lib/ai-lab/assemble-flyer"
import type { AILabGenerationResult, AILabInputs } from "@/lib/ai-lab/types"
import type { BasketWithItems } from "@/lib/baskets"
import type { StoreProfile } from "@/lib/store-profile"

const inputs: AILabInputs = {
  basket_id: "basket-1",
  language: "hi",
  paper_size: "A4",
}

const result: AILabGenerationResult = {
  hero_image_url: "data:image/png;base64,hero",
  offer_headline: "Mega Weekend",
  offer_subheadline: "Fresh savings for all",
  offer_date_text: "Valid 13-15 Jun 2026",
  primary_color: "#E53935",
  accent_color: "#FFD600",
  card_background_color: "#FFF7ED",
  product_area_background: "#FDE68A",
  footer_background_color: "#7F1D1D",
  footer_text_color: "#FFFFFF",
  price_badge_color: "#DC2626",
  offer_badge_color: "#16A34A",
  palette: {
    primary_color: "#7C2D12",
    accent_color: "#FACC15",
    grid_bg: "#FFF7ED",
    card_bg: "#FFFBEB",
    grid_border_color: "#FB923C",
    price_badge_color: "#B91C1C",
    discount_badge_bg: "#15803D",
    footer_bg: "#431407",
    footer_text_color: "#FFF7ED",
    footer_accent_color: "#FDE68A",
  },
  recommended_layout: "center-stage",
}

const basket: BasketWithItems = {
  id: "basket-1",
  store_id: "store-1",
  name: "Weekly basket",
  created_at: "2026-06-13T00:00:00.000Z",
  preview_image_url: null,
  items: [
    {
      id: "item-1",
      basket_id: "basket-1",
      position: 0,
      product_name: "Tomato",
      price: 35,
      mrp: 45,
      unit: "1 kg",
      image_url: "https://example.com/tomato.png",
      image_bank_id: null,
    },
    {
      id: "item-2",
      basket_id: "basket-1",
      position: 1,
      product_name: "Onion",
      price: 30,
      mrp: 40,
      unit: "1 kg",
      image_url: null,
      image_bank_id: null,
    },
  ],
}

const store: StoreProfile = {
  name: "City Fresh Mart",
  logo_url: "https://example.com/logo.png",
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

describe("assembleAIFlyer", () => {
  it("returns flyer zones with the AI hero and basket products", () => {
    const { zones, productStates } = assembleAIFlyer(result, inputs, basket, store)

    expect(zones.hero.headline).toBe(result.offer_headline)
    expect(zones.hero.backgroundImage).toBe(result.hero_image_url)
    expect(zones.hero.hero_mode).toBe("designed_image")
    expect(zones.productGrid.productIds).toEqual(["item-1", "item-2"])
    expect(zones.store_overrides?.store_name).toBe("City Fresh Mart")
    expect(zones.productGrid.grid_layout?.layout_id).toBe("center-stage")
    expect(productStates).toHaveLength(2)
  })

  it("keeps the generated image scoped to the hero while app-rendering grid and footer separately", () => {
    const { zones } = assembleAIFlyer(result, inputs, basket, store)

    expect(zones.hero.backgroundImage).toBe("data:image/png;base64,hero")
    expect((zones.productGrid as { backgroundImage?: unknown }).backgroundImage).toBeUndefined()
    expect(zones.productGrid.productIds).toHaveLength(2)
    expect(zones.footer.backgroundColor).toBe(result.palette?.footer_bg)
  })

  it("defaults AI designed heroes to no app-rendered text or date overlays", () => {
    const { zones } = assembleAIFlyer(result, inputs, basket, store)

    expect(zones.hero.hero_mode).toBe("designed_image")
    expect(zones.hero.show_headline_overlay).toBe(false)
    expect(zones.hero.show_subheadline_overlay).toBe(false)
    expect(zones.hero.show_date_badge).toBe(false)
    expect(zones.hero.dateBadgeVisible).toBe(false)
    expect(zones.hero.date_container?.enabled).toBe(false)
    expect(zones.hero.overlayDarkness).toBe(0)
  })

  it("applies the generated palette to app-rendered grid, cards, badges, date, and footer", () => {
    const { zones } = assembleAIFlyer(result, inputs, basket, store)

    expect(zones.hero.dateBadgeColor).toBe(result.palette?.accent_color)
    expect(zones.hero.date_container?.background_color).toBe(result.palette?.accent_color)
    expect(zones.productGrid.productAreaBackground).toBe(result.palette?.grid_bg)
    expect(zones.productGrid.cardBackground).toBe(result.palette?.card_bg)
    expect(zones.productGrid.globalCardBackground).toBe(result.palette?.card_bg)
    expect(zones.productGrid.gridBorderColor).toBe(result.palette?.grid_border_color)
    expect(zones.productGrid.priceBadgeColor).toBe(result.palette?.price_badge_color)
    expect(zones.productGrid.discountBadgeBg).toBe(result.palette?.discount_badge_bg)
    expect(zones.pricing_settings?.price_badge_color).toBe(result.palette?.price_badge_color)
    expect(zones.pricing_settings?.mrp_badge_color).toBe(result.palette?.accent_color)
    expect(zones.pricing_settings?.offer_badge_color).toBe(result.palette?.discount_badge_bg)
    expect(zones.footer.backgroundColor).toBe(result.palette?.footer_bg)
    expect(zones.footer.textColor).toBe(result.palette?.footer_text_color)
    expect(zones.footer.accentColor).toBe(result.palette?.footer_accent_color)
  })

  it("maps complete AI palette JSON aliases into editable flyer zones", () => {
    const aliasPaletteResult: AILabGenerationResult = {
      ...result,
      product_area_background: "#FFFFFF",
      card_background_color: "#FFFFFF",
      footer_background_color: "#FFFFFF",
      palette: {
        primary_color: "#0F766E",
        accent_color: "#FACC15",
        header_background_color: "#14532D",
        product_area_background_color: "#ECFDF5",
        product_card_background_color: "#FFF7ED",
        card_background_color: "#FEFCE8",
        grid_border_color: "#84CC16",
        price_badge_color: "#EA580C",
        discount_badge_color: "#166534",
        mrp_badge_color: "#F59E0B",
        date_badge_color: "#FACC15",
        footer_background_color: "#14532D",
        footer_text_color: "#FFFFFF",
        footer_accent_color: "#FDE68A",
      } as unknown as AILabGenerationResult["palette"],
    }

    const { zones } = assembleAIFlyer(aliasPaletteResult, inputs, basket, store)

    expect(zones.hero.dateBadgeColor).toBe("#FACC15")
    expect(zones.hero.date_container?.background_color).toBe("#FACC15")
    expect(zones.productGrid.productAreaBackground).toBe("#ECFDF5")
    expect(zones.productGrid.cardBackground).toBe("#FFF7ED")
    expect(zones.productGrid.globalCardBackground).toBe("#FFF7ED")
    expect(zones.productGrid.gridBorderColor).toBe("#84CC16")
    expect(zones.productGrid.priceBadgeColor).toBe("#EA580C")
    expect(zones.productGrid.discountBadgeBg).toBe("#166534")
    expect(zones.pricing_settings?.price_badge_color).toBe("#EA580C")
    expect(zones.pricing_settings?.mrp_badge_color).toBe("#F59E0B")
    expect(zones.pricing_settings?.offer_badge_color).toBe("#166534")
    expect(zones.footer.backgroundColor).toBe("#14532D")
    expect(zones.footer.textColor).toBe("#FFFFFF")
    expect(zones.footer.accentColor).toBe("#FDE68A")
  })

  it("uses a complete coordinated non-identical palette across AI flyer sections", () => {
    const { zones } = assembleAIFlyer(result, inputs, basket, store)
    const sectionColors = [
      zones.hero.dateBadgeColor,
      zones.productGrid.productAreaBackground,
      zones.productGrid.cardBackground,
      zones.productGrid.gridBorderColor,
      zones.productGrid.priceBadgeColor,
      zones.productGrid.discountBadgeBg,
      zones.footer.backgroundColor,
      zones.footer.textColor,
      zones.footer.accentColor,
    ]

    expect(sectionColors.every((color) => typeof color === "string" && /^#[0-9A-F]{6}$/i.test(color))).toBe(true)
    expect(new Set(sectionColors)).not.toHaveLength(1)
    expect(new Set(sectionColors).size).toBeGreaterThanOrEqual(6)
  })

  it("does not leave AI flyer product grid, cards, or footer plain white when palette values are available", () => {
    const whiteResult: AILabGenerationResult = {
      ...result,
      palette: {
        ...result.palette!,
        grid_bg: "#FFFFFF",
        card_bg: "#FFFFFF",
        footer_bg: "#FFFFFF",
      },
    }

    const { zones } = assembleAIFlyer(whiteResult, inputs, basket, store)

    expect(zones.productGrid.productAreaBackground).not.toBe("#FFFFFF")
    expect(zones.productGrid.cardBackground).not.toBe("#FFFFFF")
    expect(zones.productGrid.globalCardBackground).not.toBe("#FFFFFF")
    expect(zones.footer.backgroundColor).not.toBe("#FFFFFF")
  })

  it("uses a non-white coordinated fallback when generated colors are all white", () => {
    const allWhiteResult: AILabGenerationResult = {
      ...result,
      offer_headline: "Weekly Specials",
      offer_subheadline: "Fresh supermarket savings",
      primary_color: "#FFFFFF",
      accent_color: "#FFFFFF",
      product_area_background: "#FFFFFF",
      card_background_color: "#FFFFFF",
      footer_background_color: "#FFFFFF",
      footer_text_color: "#FFFFFF",
      palette: undefined,
    }

    const { zones } = assembleAIFlyer(allWhiteResult, inputs, basket, store)

    expect(zones.productGrid.productAreaBackground).not.toBe("#FFFFFF")
    expect(zones.productGrid.cardBackground).not.toBe("#FFFFFF")
    expect(zones.productGrid.globalCardBackground).not.toBe("#FFFFFF")
    expect(zones.footer.backgroundColor).not.toBe("#FFFFFF")
    expect(new Set([
      zones.productGrid.productAreaBackground,
      zones.productGrid.cardBackground,
      zones.productGrid.priceBadgeColor,
      zones.footer.backgroundColor,
    ]).size).toBeGreaterThanOrEqual(4)
  })

  it("uses a category palette fallback for app-rendered grid and footer when palette JSON is missing", () => {
    const beautyResult: AILabGenerationResult = {
      ...result,
      offer_headline: "Premium Beauty Deals",
      offer_subheadline: "Skincare and personal care offers",
      palette: undefined,
    }

    const { zones } = assembleAIFlyer(beautyResult, { ...inputs, language: "en" }, basket, store)

    expect(zones.productGrid.productAreaBackground).toBe("#FCE7F3")
    expect(zones.productGrid.cardBackground).toBe("#FFF7ED")
    expect(zones.productGrid.priceBadgeColor).toBe("#DC2626")
    expect(zones.productGrid.discountBadgeBg).toBe("#16A34A")
    expect(zones.footer.backgroundColor).toBe("#4A102A")
    expect(zones.footer.accentColor).toBe("#F9E4A8")
  })

  it("uses a green/yellow monsoon fallback palette when palette JSON is missing", () => {
    const monsoonResult: AILabGenerationResult = {
      ...result,
      offer_headline: "Monsoon Grocery Deals",
      offer_subheadline: "Tea snacks and rainy essentials",
      palette: undefined,
    }

    const { zones } = assembleAIFlyer(monsoonResult, inputs, basket, store)

    expect(zones.productGrid.productAreaBackground).toBe("#DCFCE7")
    expect(zones.productGrid.cardBackground).toBe("#FFF7ED")
    expect(zones.productGrid.gridBorderColor).toBe("#65A30D")
    expect(zones.productGrid.priceBadgeColor).toBe("#EA580C")
    expect(zones.footer.backgroundColor).toBe("#14532D")
    expect(zones.footer.accentColor).toBe("#FACC15")
  })

  it("uses a warm snacks fallback palette when palette JSON is missing", () => {
    const snacksResult: AILabGenerationResult = {
      ...result,
      offer_headline: "Biscuit Weekend Offer",
      offer_subheadline: "Namkeen chips and tea-time snacks",
      palette: undefined,
    }

    const { zones } = assembleAIFlyer(snacksResult, inputs, basket, store)

    expect(zones.productGrid.productAreaBackground).toBe("#FEF3C7")
    expect(zones.productGrid.cardBackground).toBe("#FFF7ED")
    expect(zones.productGrid.gridBorderColor).toBe("#F97316")
    expect(zones.productGrid.priceBadgeColor).toBe("#DC2626")
    expect(zones.footer.backgroundColor).toBe("#78350F")
    expect(zones.footer.accentColor).toBe("#FACC15")
  })

  it("maps basket item price, unit, and image overrides into product states", () => {
    const { productStates } = assembleAIFlyer(result, inputs, basket, store)

    expect(productStates[0].override).toMatchObject({
      name: "Tomato",
      sale_price: 35,
      regular_price: 45,
      unit: "1 kg",
      image_url: "https://example.com/tomato.png",
    })
  })
})
