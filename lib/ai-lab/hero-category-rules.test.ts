import { describe, expect, it } from "vitest"

import {
  buildCategoryLockPrompt,
  deriveHeroCategory,
  GLOBAL_HERO_NEGATIVE,
  matchHeroCategoryFromText,
} from "@/lib/ai-lab/hero-category-rules"

describe("deriveHeroCategory", () => {
  it("derives DAILY_STAPLES from 'weekend offer on daily staple'", () => {
    expect(deriveHeroCategory({ description: "weekend offer on daily staple" })).toBe("DAILY_STAPLES")
  })

  it("derives DAILY_STAPLES from a basket of atta/rice/oil even when the text is vague", () => {
    expect(
      deriveHeroCategory({ productNames: ["Aashirvaad Atta", "Basmati Rice", "Cooking Oil"], description: "weekend offer" })
    ).toBe("DAILY_STAPLES")
  })

  it("derives PERSONAL_CARE from a basket of shampoo/soap/cream", () => {
    expect(deriveHeroCategory({ productNames: ["Clinic Plus Shampoo", "Lux Soap", "Nivea Cream"] })).toBe("PERSONAL_CARE")
  })

  it("never lets user free text override a basket/category lock", () => {
    expect(
      deriveHeroCategory({ basketCategory: "DAILY_STAPLES", description: "make it cosmetics beauty shampoo jewellery mall" })
    ).toBe("DAILY_STAPLES")
    // Explicit chip beats free text too.
    expect(deriveHeroCategory({ categoryChip: "SNACKS", description: "daily staple grocery" })).toBe("SNACKS")
  })

  it("falls back to MIXED_SUPERMARKET when nothing matches", () => {
    expect(deriveHeroCategory({ description: "something unrelated" })).toBe("MIXED_SUPERMARKET")
  })
})

describe("matchHeroCategoryFromText", () => {
  it("maps category keywords", () => {
    expect(matchHeroCategoryFromText("detergent and floor cleaner")).toBe("HOUSEHOLD_CLEANING")
    expect(matchHeroCategoryFromText("milk curd paneer bread")).toBe("DAIRY_BREAKFAST")
    expect(matchHeroCategoryFromText("cola soft drink juice")).toBe("BEVERAGES")
    expect(matchHeroCategoryFromText("fresh tomato onion potato")).toBe("FRESH_PRODUCE")
    expect(matchHeroCategoryFromText("")).toBeNull()
  })
})

describe("buildCategoryLockPrompt — DAILY_STAPLES", () => {
  const { positive, negative } = buildCategoryLockPrompt("DAILY_STAPLES")
  const combined = `${positive}\n${negative}`

  it("positive includes staple visuals", () => {
    for (const term of ["atta", "rice", "dal", "oil", "sugar", "masala"]) {
      expect(positive.toLowerCase()).toContain(term)
    }
  })

  it("positive prefers blank-label, no readable pack text", () => {
    expect(positive.toLowerCase()).toMatch(/blank-label|no readable product-pack text/)
  })

  it("negative blocks cosmetics/jewellery/mall/beauty/fashion/electronics", () => {
    for (const term of ["cosmetics", "jewellery", "mall", "beauty", "fashion", "electronics"]) {
      expect(negative.toLowerCase()).toContain(term)
    }
  })

  it("positive does not name beauty/cosmetics/jewellery (only the negative may)", () => {
    for (const term of ["cosmetic", "beauty", "jewellery", "fashion", "electronics", "skincare"]) {
      expect(positive.toLowerCase()).not.toContain(term)
    }
    expect(combined.toLowerCase()).toContain("cosmetics")
  })
})

describe("GLOBAL_HERO_NEGATIVE", () => {
  it("blocks non-supermarket categories globally", () => {
    for (const term of ["cosmetics", "jewellery", "fashion", "electronics", "luxury mall", "salon"]) {
      expect(GLOBAL_HERO_NEGATIVE.toLowerCase()).toContain(term)
    }
  })
})
