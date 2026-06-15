import { beforeEach, describe, expect, it } from "vitest"

import {
  findInventoryMatch,
  lookupInventoryPrice,
  lookupPriceFromInventory,
  rememberInventoryPrice,
  rememberPriceToInventory,
} from "@/lib/inventory-price-memory"
import { INVENTORY_PRODUCTS_KEY } from "@/lib/inventory-store"
import type { Product } from "@/lib/types"

function makeInventory(): Product[] {
  return [
    {
      id: "inv-parle-g",
      name: "Parle-G 800g",
      sku: "PARLEG800",
      barcode: "8901234567890",
      image_bank_id: "bank-parle-g",
      regular_price: 60,
      sale_price: 50,
      unit: "800g",
      price_source: "manual",
    },
    {
      id: "inv-amul",
      name: "Amul Butter",
      sku: "AMUL100",
      regular_price: 62,
      sale_price: 56,
      unit: "100g",
    },
  ]
}

describe("findInventoryMatch", () => {
  it("matches by image_bank_id first", () => {
    const match = findInventoryMatch(makeInventory(), { image_bank_id: "bank-parle-g", name: "Something else" })
    expect(match?.id).toBe("inv-parle-g")
  })

  it("matches by barcode", () => {
    const match = findInventoryMatch(makeInventory(), { barcode: "8901234567890", name: "x" })
    expect(match?.id).toBe("inv-parle-g")
  })

  it("matches by SKU case-insensitively", () => {
    const match = findInventoryMatch(makeInventory(), { sku: "amul100", name: "x" })
    expect(match?.id).toBe("inv-amul")
  })

  it("matches by normalized name when no ids are given", () => {
    const match = findInventoryMatch(makeInventory(), { name: "PARLE G 800GM" })
    expect(match?.id).toBe("inv-parle-g")
  })

  it("returns null when nothing matches", () => {
    expect(findInventoryMatch(makeInventory(), { name: "Maggi Noodles" })).toBeNull()
  })
})

describe("lookupInventoryPrice", () => {
  it("returns the remembered sale price, MRP and unit", () => {
    expect(lookupInventoryPrice(makeInventory(), { name: "Parle G 800g" })).toEqual({
      sale_price: 50,
      mrp: 60,
      unit: "800g",
    })
  })

  it("returns null for unknown products", () => {
    expect(lookupInventoryPrice(makeInventory(), { name: "Unknown" })).toBeNull()
  })
})

describe("rememberInventoryPrice", () => {
  it("updates an existing item's sale price, MRP and unit", () => {
    const result = rememberInventoryPrice(makeInventory(), {
      image_bank_id: "bank-parle-g",
      name: "Parle-G 800g",
      sale_price: 48,
      mrp: 62,
      unit: "800g",
    })
    expect(result.updated).toBe(true)
    expect(result.created).toBe(false)
    const item = result.next.find((product) => product.id === "inv-parle-g")
    expect(item?.sale_price).toBe(48)
    expect(item?.regular_price).toBe(62)
    expect(item?.price_source).toBe("manual")
    expect(item?.last_price_updated_at).toBeTruthy()
  })

  it("never overwrites an existing price with a blank value", () => {
    const result = rememberInventoryPrice(makeInventory(), {
      image_bank_id: "bank-parle-g",
      name: "Parle-G 800g",
      sale_price: null,
      mrp: null,
      unit: "750g",
    })
    const item = result.next.find((product) => product.id === "inv-parle-g")
    expect(item?.sale_price).toBe(50) // unchanged
    expect(item?.regular_price).toBe(60) // unchanged
    expect(item?.unit).toBe("750g") // valid unit applied
  })

  it("creates a new inventory item when there is a valid sale price and no match", () => {
    const result = rememberInventoryPrice(makeInventory(), {
      name: "Maggi Noodles",
      sale_price: 12,
      mrp: 14,
      unit: "70g",
    })
    expect(result.created).toBe(true)
    expect(result.next).toHaveLength(3)
    expect(result.next[0]).toMatchObject({ name: "Maggi Noodles", sale_price: 12, regular_price: 14, price_source: "manual" })
  })

  it("does not create an item without a valid sale price", () => {
    const result = rememberInventoryPrice(makeInventory(), { name: "Mystery", mrp: 10, unit: "1kg" })
    expect(result.created).toBe(false)
    expect(result.next).toHaveLength(2)
  })

  it("does not mutate the input inventory array", () => {
    const inventory = makeInventory()
    rememberInventoryPrice(inventory, { name: "Parle-G 800g", sale_price: 99 })
    expect(inventory.find((product) => product.id === "inv-parle-g")?.sale_price).toBe(50)
  })
})

describe("localStorage bridges", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("remembers a price and reads it back on the next lookup", () => {
    rememberPriceToInventory({
      image_bank_id: "bank-new",
      name: "Big Parle-G",
      sale_price: 50,
      mrp: 60,
      unit: "800g",
    })

    expect(localStorage.getItem(INVENTORY_PRODUCTS_KEY)).toBeTruthy()
    const value = lookupPriceFromInventory({ image_bank_id: "bank-new", name: "Big Parle-G" })
    expect(value).toEqual({ sale_price: 50, mrp: 60, unit: "800g" })

    // A later edit updates the stored price.
    rememberPriceToInventory({ image_bank_id: "bank-new", name: "Big Parle-G", sale_price: 48 })
    expect(lookupPriceFromInventory({ image_bank_id: "bank-new", name: "Big Parle-G" })?.sale_price).toBe(48)
  })
})
