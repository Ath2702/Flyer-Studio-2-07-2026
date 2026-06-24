import { describe, expect, it } from "vitest"

import {
  DEFAULT_PRODUCT_IMAGE_POSITION,
  clampProductImagePosition,
  combineProductImagePosition,
} from "@/lib/product-image-position"

describe("product image position", () => {
  it("uses the safe centered default when config is missing", () => {
    expect(clampProductImagePosition(undefined)).toEqual(DEFAULT_PRODUCT_IMAGE_POSITION)
    expect(clampProductImagePosition(null)).toEqual({ x: 0, y: 0 })
  })

  it("clamps flyer-wide product image movement to the safe control range", () => {
    expect(clampProductImagePosition({ x: 200, y: -200 })).toEqual({ x: 20, y: -20 })
  })

  it("combines global product position with per-product image offsets without affecting card layout", () => {
    expect(combineProductImagePosition({ x: 12, y: -6 }, 10, -10)).toEqual({ x: 22, y: -16 })
  })
})
