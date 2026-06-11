import { describe, expect, it } from "vitest"

import { calculateDiscount, formatInr, formatOfferBadge, getDiscountPercent, getSaveAmount } from "@/lib/discount"
import { formatMoney, getCurrencySymbol } from "@/lib/currency"
import { matchImageBank } from "@/lib/matching"
import { getPaperDimensions, makeDefaultProductState } from "@/lib/flyer"
import { buildWhatsAppShareLink } from "@/lib/whatsapp"

const imageBank = [
  {
    id: "img-1",
    canonical_name: "amul-butter-500g",
    display_name: "Amul Butter 500g",
    category: "dairy",
    image_url: "/samples/amul-butter.png",
    aliases: ["amul butter", "butter 500g", "amul makhan"],
    brand: "Amul",
    variants: [],
  },
  {
    id: "img-2",
    canonical_name: "tomato",
    display_name: "Tomato",
    category: "fruits-vegetables",
    image_url: "/samples/tomato.png",
    aliases: ["tamatar", "tomatoes", "tomato 1kg", "tamaatar"],
    brand: null,
    variants: [],
  },
]

describe("currency helpers", () => {
  it("formats Indian rupee prices without forcing .00", () => {
    expect(getCurrencySymbol("INR")).toBe("₹")
    expect(formatMoney(45, "INR")).toBe("₹45")
    expect(formatMoney(45.5, "INR")).toBe("₹45.50")
  })

  it("falls back to ISO code when the currency is unknown", () => {
    expect(getCurrencySymbol("XYZ")).toBe("XYZ")
    expect(formatMoney(12, "XYZ")).toBe("XYZ 12")
  })
})

describe("discount helpers", () => {
  it("calculates percentage and SAVE labels from regular and sale prices", () => {
    expect(calculateDiscount(100, 75)).toEqual({ percentage: 25, saveAmount: 25 })
    expect(formatOfferBadge("percentage", 100, 75, "INR")).toBe("25% OFF")
    expect(formatOfferBadge("save", 100, 75, "INR")).toBe("SAVE ₹25")
  })

  it("formats clean MRP, sale, and save values for retail flyer price strips", () => {
    expect(formatInr(113)).toBe("₹113")
    expect(getSaveAmount(123, 113)).toBe(10)
    expect(getDiscountPercent(70, 65)).toBe(7)
    expect(formatOfferBadge("save", 123, 113, "INR")).toBe("SAVE ₹10")
  })

  it("returns no percentage when MRP is missing or not above sale price", () => {
    expect(calculateDiscount(undefined, 75)).toEqual({ percentage: 0, saveAmount: 0 })
    expect(calculateDiscount(75, 100)).toEqual({ percentage: 0, saveAmount: 0 })
  })
})

describe("matching helpers", () => {
  it("matches grocery product names through aliases and brand terms", () => {
    const [match] = matchImageBank([{ name: "Amul Butter 500g", sku: "AB500" }], imageBank)
    expect(match.image_url).toBe("/samples/amul-butter.png")
    expect(match.score).toBeGreaterThanOrEqual(0.6)
  })

  it("recognizes Hinglish aliases for Indian grocery items", () => {
    const [match] = matchImageBank([{ name: "Tamatar 1kg", sku: "TOM1" }], imageBank)
    expect(match.display_name).toBe("Tomato")
    expect(match.score).toBeGreaterThanOrEqual(0.6)
  })
})

describe("flyer helpers", () => {
  it("returns exact 96dpi paper dimensions", () => {
    expect(getPaperDimensions("A5")).toEqual({ width: 559, height: 794 })
    expect(getPaperDimensions("A4")).toEqual({ width: 794, height: 1123 })
    expect(getPaperDimensions("A3")).toEqual({ width: 1123, height: 1587 })
  })

  it("creates default product state without mutating inventory rows", () => {
    expect(makeDefaultProductState("product-1", 2)).toMatchObject({
      productId: "product-1",
      product_id: "product-1",
      positionIndex: 2,
      slot_index: 2,
      card_background_color: "#FFFFFF",
      card_transparent: false,
      image_scale: 100,
      image_offset_x: 0,
      image_offset_y: 0,
      show_price: true,
      show_mrp: true,
      show_offer_badge: true,
      offer_badge_type: "save",
      offer_badge_size: 0,
      pricing_container_style: "mrp_sale_save",
      pricing_container_size: 0,
      product_name_font_size: 0,
      override: {
        image_scale_pct: 100,
      },
      visibility: {
        show_price: true,
        show_mrp_label: true,
        show_offer_badge: true,
      },
      offer_badge: {
        type: "save",
        size_pct: 0,
      },
      pricing_container: {
        style_override: "mrp_sale_save",
        size_pct: 0,
      },
      name_font_size_pct: 0,
    })
  })
})

describe("whatsapp helpers", () => {
  it("builds one-tap share links with encoded title and public URL", () => {
    const link = buildWhatsAppShareLink("Weekend Sale", "https://cdn.example.com/flyer.png")
    expect(link).toBe(
      "https://wa.me/?text=Weekend%20Sale%20%E2%80%94%20https%3A%2F%2Fcdn.example.com%2Fflyer.png"
    )
  })
})
