import { describe, expect, it } from "vitest"

import { inferProductCategory } from "@/lib/inventory-category"

describe("inferProductCategory", () => {
  it("classifies common biscuit products (including brand names) as biscuits", () => {
    expect(inferProductCategory("Britannia Marie Gold Marie Biscuits")).toBe("biscuits")
    expect(inferProductCategory("Parle-G Gold Biscuit")).toBe("biscuits")
    expect(inferProductCategory("Hide & Seek Choco Chip Cookies")).toBe("biscuits")
    expect(inferProductCategory("Britannia Good Day Cashew")).toBe("biscuits")
  })

  it("keeps Oreo biscuits as biscuits even though the name mentions chocolate", () => {
    expect(inferProductCategory("Oreo Chocolate Flavour Sandwich Cream Biscuits")).toBe("biscuits")
  })

  it("classifies Cadbury Dairy Milk as chocolate, not dairy", () => {
    expect(inferProductCategory("Cadbury Dairy Milk")).toBe("chocolate")
  })

  it("still classifies plain milk products as dairy", () => {
    expect(inferProductCategory("Amul Gold Milk 1 L")).toBe("dairy")
    expect(inferProductCategory("Amul Butter 500 g")).toBe("dairy")
  })

  it("classifies cleaning and laundry products into their own aisles", () => {
    expect(inferProductCategory("Surf Excel Detergent Powder")).toBe("laundry")
    expect(inferProductCategory("Harpic Toilet Cleaner")).toBe("cleaning")
  })

  it("classifies everyday grocery staples, oil and produce", () => {
    expect(inferProductCategory("Sunflower Oil 1 L")).toBe("oil")
    expect(inferProductCategory("Fortune Atta 5 kg")).toBe("staples")
    expect(inferProductCategory("Fresh Tomato")).toBe("vegetables")
    expect(inferProductCategory("Maggi Noodles")).toBe("noodles")
  })

  it("returns null when nothing matches confidently", () => {
    expect(inferProductCategory("Mystery Item XYZ")).toBeNull()
    expect(inferProductCategory("")).toBeNull()
    expect(inferProductCategory(null)).toBeNull()
  })
})
