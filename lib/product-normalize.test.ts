import { describe, expect, it } from "vitest"

import { namesMatch, normalizeProductName, normalizeTokens, productMatchKey } from "@/lib/product-normalize"

describe("normalizeProductName", () => {
  it("lowercases, trims and collapses whitespace", () => {
    expect(normalizeProductName("  Parle-G   Biscuits  ")).toBe("parle g biscuits")
  })

  it("unifies gram unit spellings", () => {
    expect(normalizeProductName("Parle-G 800 g")).toBe("parle g 800g")
    expect(normalizeProductName("PARLE G 800GM")).toBe("parle g 800g")
    expect(normalizeProductName("Parle G 800grams")).toBe("parle g 800g")
  })

  it("unifies kg, ml and litre units without mangling them", () => {
    expect(normalizeProductName("Aashirvaad Atta 5 KG")).toBe("aashirvaad atta 5kg")
    expect(normalizeProductName("Coca Cola 750 ml")).toBe("coca cola 750ml")
    expect(normalizeProductName("Oil 1 Litre")).toBe("oil 1l")
    expect(normalizeProductName("Oil 1 ltr")).toBe("oil 1l")
  })

  it("strips currency markers and punctuation", () => {
    expect(normalizeProductName("Sugar @ ₹50/kg")).toBe("sugar 50 kg")
    expect(normalizeProductName("Rs. 60 Toor Dal")).toBe("60 toor dal")
  })

  it("handles blank input", () => {
    expect(normalizeProductName("")).toBe("")
    expect(normalizeProductName(null)).toBe("")
    expect(normalizeProductName(undefined)).toBe("")
  })
})

describe("normalizeTokens", () => {
  it("drops packaging noise words when requested", () => {
    expect(normalizeTokens("Parle G Big Pack 800g", { dropNoise: true })).toEqual(["parle", "g", "big", "800g"])
    expect(normalizeTokens("Parle G Big Pack 800g")).toContain("pack")
  })
})

describe("productMatchKey", () => {
  it("combines brand and name into a noise-free key", () => {
    expect(productMatchKey("G 800g", "Parle")).toBe("parle g 800g")
  })
})

describe("namesMatch", () => {
  it("matches the Parle-G variants reasonably", () => {
    expect(namesMatch("Parle-G 800 g", "PARLE G 800GM")).toBe(true)
    expect(namesMatch("Parle-G 800 g", "Parle G Big Pack 800g")).toBe(true)
    expect(namesMatch("PARLE G 800GM", "Parle G Big Pack 800g")).toBe(true)
  })

  it("does not match clearly different products", () => {
    expect(namesMatch("Parle-G 800g", "Amul Butter 100g")).toBe(false)
    expect(namesMatch("Tata Salt 1kg", "Tata Tea 250g")).toBe(false)
  })

  it("returns false for blank names", () => {
    expect(namesMatch("", "Parle-G")).toBe(false)
    expect(namesMatch("Parle-G", "")).toBe(false)
  })
})
