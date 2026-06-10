import { describe, expect, it } from "vitest"

import { DEFAULT_PRICING_SETTINGS, getOfferBadgeText } from "@/lib/discount"
import type { Product, ProductState } from "@/lib/types"

const tomato: Product = {
  id: "prod-fresh-tomato",
  name: "Fresh Tomato",
  sale_price: 45,
  regular_price: 60,
}

describe("flyer pricing helpers", () => {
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
})
