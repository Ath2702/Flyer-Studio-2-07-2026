import { describe, expect, it } from "vitest"

import { prepareBasketItemBatchRows } from "@/lib/basket-item-batch"

describe("prepareBasketItemBatchRows", () => {
  it("skips duplicate catalog products and marks missing price details", () => {
    const result = prepareBasketItemBatchRows({
      basketId: "basket-1",
      currentCount: 2,
      maxItems: 15,
      existingImageBankIds: new Set(["bank-1"]),
      items: [
        { product_name: "Amul Milk", image_url: "/amul.png", image_bank_id: "bank-1" },
        { product_name: "Tata Tea", image_url: "/tea.png", image_bank_id: "bank-2", price: 120, mrp: 135, unit: "250g" },
        { product_name: "Surf Excel", image_url: "/surf.png", image_bank_id: "bank-3" },
      ],
    })

    expect(result.duplicateCount).toBe(1)
    expect(result.rows).toHaveLength(2)
    expect(result.rows[0]).toMatchObject({
      basket_id: "basket-1",
      position: 2,
      product_name: "Tata Tea",
      image_bank_id: "bank-2",
      needs_details: false,
    })
    expect(result.rows[1]).toMatchObject({
      position: 3,
      product_name: "Surf Excel",
      image_bank_id: "bank-3",
      needs_details: true,
    })
  })

  it("caps rows to remaining basket capacity", () => {
    const result = prepareBasketItemBatchRows({
      basketId: "basket-1",
      currentCount: 14,
      maxItems: 15,
      existingImageBankIds: new Set(),
      items: [
        { product_name: "One", image_bank_id: "bank-1" },
        { product_name: "Two", image_bank_id: "bank-2" },
      ],
    })

    expect(result.rows).toHaveLength(1)
    expect(result.skippedForCapacity).toBe(1)
  })
})
