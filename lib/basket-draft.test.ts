import { beforeEach, describe, expect, it } from "vitest"

import { basketDraftKey, readBasketDraft, writeBasketDraft } from "@/lib/basket-draft"

const product = { product_name: "Tata Tea", price: "45", mrp: "55", unit: "", image_url: "/tea.png", image_bank_id: "tea-tata" }

describe("basket draft storage", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("uses the scoped flayer basket draft key", () => {
    writeBasketDraft({ name: "Weekend", selected_products: [product] }, "store-1")

    expect(basketDraftKey("store-1")).toBe("flayer:basket-draft:new:store-1")
    expect(JSON.parse(localStorage.getItem("flayer:basket-draft:new:store-1") ?? "{}").selected_product_ids).toEqual(["tea-tata"])
  })

  it("recovers legacy flyer basket draft keys", () => {
    localStorage.setItem(
      "flyer:basket-draft:new:local-device",
      JSON.stringify({ name: "Legacy", selected_products: [product], selected_product_ids: ["tea-tata"], updated_at: "2026-06-14T00:00:00.000Z" })
    )

    expect(readBasketDraft()?.name).toBe("Legacy")
  })
})
