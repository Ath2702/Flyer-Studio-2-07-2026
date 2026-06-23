import { expect, test } from "@playwright/test"

import { buildHeroImagePrompt, detectContextSignals } from "../../lib/ai-lab/prompt-builder"
import type { AILabInputs } from "../../lib/ai-lab/types"
import type { BasketWithItems } from "../../lib/baskets"
import type { StoreProfile } from "../../lib/store-profile"

const store: StoreProfile = {
  name: "E2E Fresh Mart",
  logo_url: undefined,
  whatsapp_number: "+91 9876543210",
  phone: "+91 9999999999",
  address: "MG Road, Pune",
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

const copy = {
  offer_headline: "WEEKEND STAPLES SALE",
  primary_color: "#E53935",
  accent_color: "#FFD600",
}

function basketOf(names: string[], language = "en"): { basket: BasketWithItems; inputs: AILabInputs } {
  const basket: BasketWithItems = {
    id: "basket-1",
    store_id: "store-1",
    name: "Daily staples basket",
    created_at: "2026-06-15T00:00:00.000Z",
    preview_image_url: null,
    items: names.map((name, index) => ({
      id: `item-${index}`,
      basket_id: "basket-1",
      position: index,
      product_name: name,
      price: 100,
      mrp: 120,
      unit: "1 kg",
      image_url: null,
      image_bank_id: null,
    })),
  }
  return { basket, inputs: { basket_id: basket.id, language, paper_size: "A4" } }
}

test.describe("AI category/language prompt builder regression", () => {
  test("derives DAILY_STAPLES and includes staple visuals for a daily-staples prompt", () => {
    const { basket, inputs } = basketOf(["Aashirvaad Atta"])
    const context = detectContextSignals(inputs, basket, store, "weekend offer on daily staple")
    const prompt = buildHeroImagePrompt(context, copy, "weekend offer on daily staple", null)

    expect(prompt).toContain("DERIVED SUPERMARKET CATEGORY: DAILY STAPLES")
    for (const term of ["atta", "rice", "dal", "oil", "sugar", "masala"]) {
      expect(prompt.toLowerCase()).toContain(term)
    }
  })

  test("blocks cosmetics, jewellery, mall, beauty, fashion, and electronics for daily staples", () => {
    const { basket, inputs } = basketOf(["Aashirvaad Atta"])
    const context = detectContextSignals(inputs, basket, store, "weekend offer on daily staple")
    const prompt = buildHeroImagePrompt(context, copy, "weekend offer on daily staple", null).toLowerCase()

    for (const term of ["cosmetics", "jewellery", "mall", "beauty", "fashion", "electronics"]) {
      expect(prompt).toContain(term)
    }
  })

  test("English mode blocks Hindi/Marathi/Devanagari rendered labels", () => {
    const { basket, inputs } = basketOf(["Aashirvaad Atta"])
    const context = detectContextSignals(inputs, basket, store, "weekend offer")
    const prompt = buildHeroImagePrompt(context, copy, "weekend offer", basket)

    expect(prompt).toContain("No Hindi text")
    expect(prompt).toContain("No Marathi text")
    expect(prompt).toContain("No Devanagari script")
  })

  test("basket category beats ambiguous or conflicting user free text", () => {
    const { basket, inputs } = basketOf(["Aashirvaad Atta", "Basmati Rice", "Cooking Oil"])
    const context = detectContextSignals(inputs, basket, store, "make it cosmetics jewellery beauty mall")
    const prompt = buildHeroImagePrompt(context, copy, "make it cosmetics jewellery beauty mall", basket)

    expect(prompt).toContain("DERIVED SUPERMARKET CATEGORY: DAILY STAPLES")
  })
})
