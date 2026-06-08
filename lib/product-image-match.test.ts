import { describe, expect, it } from "vitest"

import { PRODUCT_IMAGE_BANK } from "@/lib/product-image-bank"
import { findProductImageMatch } from "@/lib/product-image-match"

describe("product image bank matching", () => {
  it("ships at least 100 generated image-bank entries", () => {
    expect(PRODUCT_IMAGE_BANK.length).toBeGreaterThanOrEqual(100)
    expect(PRODUCT_IMAGE_BANK.every((item) => item.image_url.startsWith("data:image/svg+xml"))).toBe(true)
  })

  it.each([
    ["Tomato", "Fresh Tomato"],
    ["Tamato", "Fresh Tomato"],
    ["Onion 1kg", "Onion"],
    ["Tata namak", "Tata Salt"],
    ["Amul butter 500g", "Amul Butter"],
    ["Surf excel 1kg", "Surf Excel"],
    ["Maggi noodles", "Maggi Noodles"],
  ])("matches %s to %s", (input, expected) => {
    expect(findProductImageMatch(input)?.canonical_name).toBe(expected)
  })
})
