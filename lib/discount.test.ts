import { describe, expect, it } from "vitest"

import { DEFAULT_PRICING_SETTINGS, getOfferBadgeLabel, getOfferBadgeText, isInvalidDiscountPricing, normalizePricingSettings } from "@/lib/discount"
import type { Product, ProductState } from "@/lib/types"

const tomato: Product = {
  id: "prod-fresh-tomato",
  name: "Fresh Tomato",
  sale_price: 45,
  regular_price: 60,
}

describe("flyer pricing helpers", () => {
  it("calculates central offer badge labels without broken fallback text", () => {
    expect(getOfferBadgeLabel({ sale_price: 113, regular_price: 123, badge_type: "save" })).toBe("SAVE \u20b910")
    expect(getOfferBadgeLabel({ sale_price: 113, regular_price: null, badge_type: "save" })).toBeNull()
    expect(getOfferBadgeLabel({ sale_price: 113, regular_price: 100, badge_type: "save" })).toBeNull()
    expect(getOfferBadgeLabel({ sale_price: 75, regular_price: 100, badge_type: "percentage" })).toBe("25% OFF")
    expect(getOfferBadgeLabel({ sale_price: 75, regular_price: undefined, badge_type: "percentage" })).toBeNull()
    expect(getOfferBadgeLabel({ sale_price: 45, regular_price: 60, badge_type: "custom", custom_offer_text: "HOT DEAL" })).toBe("HOT DEAL")
    expect(getOfferBadgeLabel({ sale_price: 45, regular_price: 60, badge_type: "custom", custom_offer_text: "" })).toBe("OFFER")
    expect(getOfferBadgeLabel({ sale_price: 45, regular_price: 60, badge_type: "none" })).toBeNull()
    expect(getOfferBadgeLabel({ sale_price: Number.NaN, regular_price: 60, badge_type: "percentage" })).toBeNull()
    // Buy 1 Get 1 is a fixed label and needs no MRP/discount maths.
    expect(getOfferBadgeLabel({ sale_price: 45, regular_price: null, badge_type: "bogo" })).toBe("BUY 1 GET 1 FREE")
  })

  it("identifies invalid discount pricing only for SAVE and percentage badges", () => {
    expect(isInvalidDiscountPricing({ sale_price: 158, regular_price: 60, badge_type: "percentage" })).toBe(true)
    expect(isInvalidDiscountPricing({ sale_price: 158, regular_price: undefined, badge_type: "save" })).toBe(true)
    expect(isInvalidDiscountPricing({ sale_price: 158, regular_price: 199, badge_type: "percentage" })).toBe(false)
    expect(isInvalidDiscountPricing({ sale_price: 158, regular_price: 60, badge_type: "custom" })).toBe(false)
    expect(isInvalidDiscountPricing({ sale_price: 158, regular_price: 60, badge_type: "none" })).toBe(false)
    // BOGO never needs MRP, so it is never "invalid".
    expect(isInvalidDiscountPricing({ sale_price: 158, regular_price: undefined, badge_type: "bogo" })).toBe(false)
  })

  it("defaults flyer price tags to the MRP sale save retail style", () => {
    expect(DEFAULT_PRICING_SETTINGS.price_tag_style).toBe("mrp_sale_save")
  })

  it("leaves the linked price-block position unset until the user chooses one", () => {
    expect(DEFAULT_PRICING_SETTINGS.price_block_position).toBeUndefined()
    expect(normalizePricingSettings(null).price_block_position).toBeUndefined()
    expect(normalizePricingSettings({ price_block_position: { x: 0, y: 0 } }).price_block_position).toEqual({ x: 0, y: 0 })
  })

  it("leaves the offer-badge block position unset until the user chooses one", () => {
    expect(DEFAULT_PRICING_SETTINGS.offer_badge_block_position).toBeUndefined()
    expect(normalizePricingSettings(null).offer_badge_block_position).toBeUndefined()
    expect(normalizePricingSettings({ offer_badge_block_position: { x: 0, y: 0 } }).offer_badge_block_position).toEqual({ x: 0, y: 0 })
  })

  it("formats SAVE badges from global flyer pricing settings", () => {
    expect(getOfferBadgeText(tomato, DEFAULT_PRICING_SETTINGS)).toBe("SAVE \u20b915")
  })

  it("switches the whole flyer to percentage OFF badges", () => {
    expect(getOfferBadgeText(tomato, { ...DEFAULT_PRICING_SETTINGS, offer_badge_type: "percentage" })).toBe("25% OFF")
  })

  it("hides offer badge when MRP is missing but still allows offers when MRP display is disabled", () => {
    expect(getOfferBadgeText({ ...tomato, regular_price: null }, DEFAULT_PRICING_SETTINGS)).toBeNull()
    expect(getOfferBadgeText(tomato, { ...DEFAULT_PRICING_SETTINGS, show_mrp: false })).toBe("SAVE \u20b915")
    expect(getOfferBadgeText(tomato, { ...DEFAULT_PRICING_SETTINGS, show_offer_badge: false })).toBeNull()
  })

  it("allows one product to opt out of global badge type", () => {
    const override: Partial<ProductState> = {
      use_global_pricing: false,
      show_offer_badge: true,
      offer_badge_type: "percentage",
    }

    expect(getOfferBadgeText(tomato, DEFAULT_PRICING_SETTINGS, override)).toBe("25% OFF")
  })

  it("keeps custom global and product-level badges visible with a safe fallback", () => {
    expect(getOfferBadgeText(tomato, { ...DEFAULT_PRICING_SETTINGS, offer_badge_type: "custom", custom_offer_text: "" })).toBe("OFFER")
    expect(getOfferBadgeText(tomato, DEFAULT_PRICING_SETTINGS, {
      use_global_pricing: false,
      show_offer_badge: true,
      offer_badge_type: "custom",
      custom_offer_text: "",
    })).toBe("OFFER")
  })
})
