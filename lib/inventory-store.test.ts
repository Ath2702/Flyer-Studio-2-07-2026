import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { getInventoryProducts, getLastInventorySaveStatus, saveInventoryProducts, upsertInventoryProduct } from "@/lib/inventory-store"
import type { Product } from "@/lib/types"

const baseProducts: Product[] = [
  {
    id: "prod-fresh-tomato",
    name: "Fresh Tomato",
    regular_price: 60,
    sale_price: 45,
    unit: "1 kg",
    image_url: "sample-tomato",
    image_source: "sample",
    is_custom_image: false,
  },
  {
    id: "prod-onion",
    name: "Onion",
    regular_price: 48,
    sale_price: 34,
    unit: "1 kg",
    image_url: "sample-onion",
    image_source: "sample",
    is_custom_image: false,
  },
]

describe("inventory product storage", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("merges persisted inventory image updates over sample product rows", () => {
    const listener = vi.fn()
    window.addEventListener("inventory-products-changed", listener)

    upsertInventoryProduct({
      ...baseProducts[0],
      image_url: "uploaded-tomato",
      image_source: "custom-upload",
      is_custom_image: true,
    })

    expect(getInventoryProducts(baseProducts)[0]).toMatchObject({
      id: "prod-fresh-tomato",
      image_url: "uploaded-tomato",
      image_source: "custom-upload",
      is_custom_image: true,
    })
    expect(getInventoryProducts(baseProducts)[1].image_url).toBe("sample-onion")
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it("saves ordered inventory rows and tolerates corrupt storage", () => {
    saveInventoryProducts([baseProducts[1]])

    expect(getInventoryProducts(baseProducts).map((product) => product.id)).toEqual(["prod-onion", "prod-fresh-tomato"])

    localStorage.setItem("shelfsnap_inventory_products_v1", "{bad json")
    expect(getInventoryProducts(baseProducts)).toEqual(baseProducts)
  })

  describe("localStorage quota handling", () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it("never throws on QuotaExceededError and prunes base rows with no owner value", () => {
      const ownerEntry: Product = {
        ...baseProducts[0],
        sale_price: 42,
        price_source: "manual",
        last_price_updated_at: new Date().toISOString(),
      }
      // A baked-in base copy with no owner pricing signal (safe to drop).
      const bakedBase: Product = { ...baseProducts[1], sale_price: 0, unit: "", is_custom_image: false }

      const realSetItem = Storage.prototype.setItem
      const setItem = vi.spyOn(Storage.prototype, "setItem")
      // First write (full set) overflows; pruned retry succeeds.
      let calls = 0
      setItem.mockImplementation(function (this: Storage, key: string, value: string) {
        calls += 1
        if (calls === 1) throw new DOMException("quota", "QuotaExceededError")
        realSetItem.call(this, key, value)
      })

      expect(() => saveInventoryProducts([bakedBase, ownerEntry])).not.toThrow()
      expect(getLastInventorySaveStatus().ok).toBe(true)
      // base copy pruned, owner entry kept
      const stored = JSON.parse(localStorage.getItem("shelfsnap_inventory_products_v1") ?? "[]") as Product[]
      expect(stored.map((p) => p.id)).toEqual([ownerEntry.id])
    })

    it("reports failure (without throwing) when even the pruned set will not fit", () => {
      const setItem = vi.spyOn(Storage.prototype, "setItem")
      setItem.mockImplementation(() => {
        throw new DOMException("quota", "QuotaExceededError")
      })
      const ownerEntry: Product = {
        ...baseProducts[0],
        price_source: "manual",
        last_price_updated_at: new Date().toISOString(),
      }
      expect(() => saveInventoryProducts([ownerEntry])).not.toThrow()
      expect(getLastInventorySaveStatus().ok).toBe(false)
      expect(getLastInventorySaveStatus().error).toBe("quota-exceeded")
    })
  })
})
