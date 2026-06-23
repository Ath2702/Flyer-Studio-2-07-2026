import { describe, expect, it } from "vitest"

import { deriveBasketLockCategory } from "@/lib/ai-lab/prompt-builder"

function basket(name: string, products: string[]) {
  return { name, items: products.map((product_name) => ({ product_name })) }
}

describe("deriveBasketLockCategory (auto-select category chip from basket)", () => {
  it("selects PERSONAL_CARE for a personal-care basket — never DAILY_STAPLES", () => {
    const category = deriveBasketLockCategory(
      basket("BEA Personal Care", ["Clinic Plus Shampoo", "Lux Soap", "Nivea Cream", "Colgate Toothpaste"])
    )
    expect(category).toBe("PERSONAL_CARE")
    expect(category).not.toBe("DAILY_STAPLES")
  })

  it("selects SNACKS for a snacks/biscuits basket", () => {
    expect(
      deriveBasketLockCategory(basket("Snack Basket", ["Parle-G Biscuits", "Lays Chips", "Haldiram Namkeen", "Dark Fantasy Cookies"]))
    ).toBe("SNACKS")
  })

  it("selects DAILY_STAPLES for an atta/rice/dal basket", () => {
    expect(
      deriveBasketLockCategory(basket("Monthly Ration", ["Aashirvaad Atta", "Basmati Rice", "Toor Dal", "Cooking Oil"]))
    ).toBe("DAILY_STAPLES")
  })

  it("selects MIXED_SUPERMARKET for a broad mixed basket", () => {
    const category = deriveBasketLockCategory(
      basket("Big Weekend Basket", [
        "Aashirvaad Atta",
        "Lays Chips",
        "Amul Milk",
        "Surf Excel Detergent",
        "Coca Cola",
        "Lux Soap",
      ])
    )
    expect(category).toBe("MIXED_SUPERMARKET")
  })

  it("falls back to MIXED_SUPERMARKET for an empty/unknown basket", () => {
    expect(deriveBasketLockCategory(basket("", []))).toBe("MIXED_SUPERMARKET")
    expect(deriveBasketLockCategory(null)).toBe("MIXED_SUPERMARKET")
  })

  it("ignores the user prompt entirely — only the basket decides the category", () => {
    // The personal-care basket stays PERSONAL_CARE regardless of any occasion the
    // user might type; the prompt is never an input to this derivation.
    expect(
      deriveBasketLockCategory(basket("Personal Care", ["Shampoo", "Soap", "Face Wash"]))
    ).toBe("PERSONAL_CARE")
  })
})
