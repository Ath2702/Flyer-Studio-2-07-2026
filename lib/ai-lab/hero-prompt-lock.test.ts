import { describe, expect, it } from "vitest"

import { buildHeroImagePrompt, detectContextSignals } from "@/lib/ai-lab/prompt-builder"
import type { AILabInputs } from "@/lib/ai-lab/types"
import type { BasketWithItems } from "@/lib/baskets"
import type { StoreProfile } from "@/lib/store-profile"

const store: StoreProfile = {
  name: "City Fresh Mart",
  logo_url: undefined,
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

function basketOf(names: string[], language = "en"): { basket: BasketWithItems; inputs: AILabInputs } {
  const basket: BasketWithItems = {
    id: "basket-1",
    store_id: "store-1",
    name: "Test basket",
    created_at: "2026-06-13T00:00:00.000Z",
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
  const inputs: AILabInputs = { basket_id: "basket-1", language, paper_size: "A4" }
  return { basket, inputs }
}

const copy = { offer_headline: "WEEKEND STAPLES SALE", primary_color: "#E53935", accent_color: "#FFD600" }

// Treat a prompt line as "negative" if it contains a negation/avoidance cue.
function isNegativeLine(line: string) {
  return /\b(no|not|do not|don't|avoid|without|never|non-)\b|negative/i.test(line)
}

describe("buildHeroImagePrompt category + language lock", () => {
  it("locks 'weekend offer on daily staple' (no basket) to DAILY STAPLES with staple visuals", () => {
    const { basket, inputs } = basketOf(["Aashirvaad Atta"]) // context source only
    const context = detectContextSignals(inputs, basket, store, "weekend offer on daily staple")
    // Pass no basket so the user description drives the lock.
    const prompt = buildHeroImagePrompt(context, copy, "weekend offer on daily staple", null)

    expect(prompt).toContain("DERIVED SUPERMARKET CATEGORY: DAILY STAPLES")
    for (const term of ["atta", "rice", "dal", "oil", "sugar", "masala"]) {
      expect(prompt.toLowerCase()).toContain(term)
    }
  })

  it("includes negatives blocking cosmetics/jewellery/mall/beauty/fashion/electronics", () => {
    const { basket, inputs } = basketOf(["Aashirvaad Atta"])
    const context = detectContextSignals(inputs, basket, store, "weekend offer on daily staple")
    const prompt = buildHeroImagePrompt(context, copy, "weekend offer on daily staple", null).toLowerCase()
    for (const term of ["cosmetics", "jewellery", "mall", "beauty", "fashion", "electronics"]) {
      expect(prompt).toContain(term)
    }
  })

  it("includes the English language negatives and blank-label preference", () => {
    const { basket, inputs } = basketOf(["Aashirvaad Atta"])
    const context = detectContextSignals(inputs, basket, store, "weekend offer on daily staple")
    const prompt = buildHeroImagePrompt(context, copy, "weekend offer on daily staple", null)
    expect(prompt).toContain("No Hindi text")
    expect(prompt).toContain("No Marathi text")
    expect(prompt).toContain("No Devanagari script")
    expect(prompt.toLowerCase()).toMatch(/blank-label|no readable product-pack text/)
  })

  it("only mentions blocked categories inside negative/avoidance lines", () => {
    const { basket, inputs } = basketOf(["Aashirvaad Atta"])
    const context = detectContextSignals(inputs, basket, store, "weekend offer on daily staple")
    const prompt = buildHeroImagePrompt(context, copy, "weekend offer on daily staple", null)
    const banned = ["beauty", "skincare", "cosmetic", "jewellery", "jewelry", "fashion", "electronics", "luxury mall"]
    for (const line of prompt.split("\n")) {
      const lower = line.toLowerCase()
      for (const term of banned) {
        if (lower.includes(term)) {
          expect(isNegativeLine(line), `"${term}" appeared in a positive line: ${line}`).toBe(true)
        }
      }
    }
  })

  it("lets a basket category beat conflicting user free text", () => {
    const { basket, inputs } = basketOf(["Aashirvaad Atta", "Basmati Rice", "Cooking Oil"]) // staples basket
    const context = detectContextSignals(inputs, basket, store, "make it a glamorous cosmetics beauty mall")
    const prompt = buildHeroImagePrompt(context, copy, "make it a glamorous cosmetics beauty mall", basket)
    expect(prompt).toContain("DERIVED SUPERMARKET CATEGORY: DAILY STAPLES")
  })

  it("uses Marathi language lock only when language is mr", () => {
    const { basket, inputs } = basketOf(["Aashirvaad Atta"], "mr")
    const context = detectContextSignals(inputs, basket, store, "weekend offer")
    const prompt = buildHeroImagePrompt(context, copy, "weekend offer", basket)
    expect(prompt).toContain("Flyer language: Marathi")
  })
})
