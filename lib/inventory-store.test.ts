import { beforeEach, describe, expect, it, vi } from "vitest"

import { getInventoryProducts, saveInventoryProducts, upsertInventoryProduct } from "@/lib/inventory-store"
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
})
