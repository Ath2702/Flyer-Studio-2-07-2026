import { beforeEach, describe, expect, it } from "vitest"

import { lookupPriceFromInventory, rememberPriceToInventory } from "@/lib/inventory-price-memory"
import { INVENTORY_PRODUCTS_KEY, readStoredInventoryProducts } from "@/lib/inventory-store"
import { resolveFlyerInventoryInput, syncFlyerProductToInventory } from "@/lib/inventory-sync"
import { makeDefaultProductState } from "@/lib/flyer"
import type { Product, ProductState } from "@/lib/types"

function baseProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: "prod-1",
    name: "Parle-G Gold Biscuit",
    sale_price: 25,
    regular_price: 30,
    unit: "1 kg",
    image_url: "/catalog/parle-g.png",
    image_bank_id: "bank-parle-g",
    ...overrides,
  }
}

function stateWith(overrides: Partial<ProductState["override"]> = {}, rest: Partial<ProductState> = {}): ProductState {
  const base = makeDefaultProductState("prod-1", 0)
  return { ...base, ...rest, override: { ...base.override, ...overrides } }
}

describe("resolveFlyerInventoryInput", () => {
  it("uses the flyer override values over the base product", () => {
    const input = resolveFlyerInventoryInput(baseProduct(), stateWith({ name: "Parle-G Family Pack", sale_price: 28, regular_price: 35, unit: "1.2 kg" }))

    expect(input.name).toBe("Parle-G Family Pack")
    expect(input.sale_price).toBe(28)
    expect(input.mrp).toBe(35)
    expect(input.unit).toBe("1.2 kg")
  })

  it("prefers a user-uploaded image and infers a category from the name", () => {
    const input = resolveFlyerInventoryInput(baseProduct({ category: null, image_url: "/catalog/parle-g.png" }), stateWith({}, { custom_image_url: "data:image/png;base64,USERUPLOAD" }))

    expect(input.image_url).toBe("data:image/png;base64,USERUPLOAD")
    // No explicit category on the product → inferred from "Parle-G … Biscuit".
    expect(input.category).toBe("biscuits")
    expect(input.image_bank_id).toBe("bank-parle-g")
  })

  it("prefers a replacement state's image-bank id over the base product link", () => {
    const input = resolveFlyerInventoryInput(baseProduct({ image_bank_id: "bank-parle-g" }), stateWith({ name: "Tata Tea Gold" }, { image_bank_id: "tata-tea-gold" }))

    expect(input.image_bank_id).toBe("tata-tea-gold")
  })

  it("keeps an explicit product category instead of inferring", () => {
    const input = resolveFlyerInventoryInput(baseProduct({ category: "festive-combo" }), undefined)
    expect(input.category).toBe("festive-combo")
  })

  it("falls back to base product values when there is no override", () => {
    const input = resolveFlyerInventoryInput(baseProduct(), undefined)
    expect(input).toMatchObject({ name: "Parle-G Gold Biscuit", sale_price: 25, mrp: 30, unit: "1 kg" })
  })
})

describe("syncFlyerProductToInventory", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("creates a categorized inventory row from an edited flyer product", () => {
    const result = syncFlyerProductToInventory(baseProduct({ category: null }), stateWith({ sale_price: 27, regular_price: 32 }))

    expect(result.created).toBe(true)
    expect(localStorage.getItem(INVENTORY_PRODUCTS_KEY)).toBeTruthy()

    const stored = readStoredInventoryProducts()
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({ name: "Parle-G Gold Biscuit", sale_price: 27, regular_price: 32, category: "biscuits" })

    // The next flyer can read the remembered price back.
    expect(lookupPriceFromInventory({ name: "Parle-G Gold Biscuit" })).toMatchObject({ sale_price: 27, mrp: 32 })
  })

  it("updates the remembered price when the same product is edited again", () => {
    syncFlyerProductToInventory(baseProduct({ category: null }), stateWith({ sale_price: 27 }))
    const result = syncFlyerProductToInventory(baseProduct({ category: null }), stateWith({ sale_price: 24 }))

    expect(result.updated).toBe(true)
    expect(lookupPriceFromInventory({ name: "Parle-G Gold Biscuit" })?.sale_price).toBe(24)
    expect(readStoredInventoryProducts()).toHaveLength(1)
  })

  it("backfills the category on an existing uncategorized inventory row", () => {
    // Seed an inventory row with a price but no category (e.g. older basket save).
    rememberPriceToInventory({ image_bank_id: "bank-parle-g", name: "Parle-G Gold Biscuit", sale_price: 25 })
    expect(readStoredInventoryProducts()[0]?.category ?? null).toBeNull()

    syncFlyerProductToInventory(baseProduct({ category: null }), stateWith({ sale_price: 25 }))

    expect(readStoredInventoryProducts()[0]?.category).toBe("biscuits")
  })

  it("never throws and reports nothing saved for a product without a name or price", () => {
    const result = syncFlyerProductToInventory(baseProduct({ name: "", sale_price: 0, regular_price: null, unit: null, image_url: null }), undefined)
    expect(result).toEqual({ updated: false, created: false, saved: false })
  })
})
