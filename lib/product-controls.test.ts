import { describe, expect, it } from "vitest"

import { makeDefaultProductState } from "@/lib/flyer"
import { cellToLayout, createGridMetrics } from "@/lib/grid-layout"
import {
  insertProductIntoSlot,
  markProductRemoved,
  normalizeProductControls,
  swapProductSlots,
} from "@/lib/product-controls"

describe("product controls state helpers", () => {
  const metrics = createGridMetrics({ width: 500, height: 300, columns: 5, rows: 3, gap: 10 })
  const firstLayout = cellToLayout(metrics, { col: 0, row: 0 })
  const ninthLayout = cellToLayout(metrics, { col: 3, row: 1 })

  it("normalizes product control defaults without duplicating inventory data", () => {
    const state = normalizeProductControls(makeDefaultProductState("prod-fresh-tomato", 0), {
      id: "prod-fresh-tomato",
      name: "Fresh Tomato",
      sale_price: 113,
      regular_price: 123,
    })

    expect(state).toMatchObject({
      productId: "prod-fresh-tomato",
      product_id: "prod-fresh-tomato",
      positionIndex: 0,
      slot_index: 0,
      removed_from_flyer: false,
      card_background_color: "#FFFFFF",
      card_transparent: false,
      image_scale: 100,
      image_offset_x: 0,
      image_offset_y: 0,
      use_global_pricing: true,
      show_price: true,
      show_mrp: true,
      show_offer_badge: true,
      offer_badge_type: "save",
      offer_badge_size: 0,
      pricing_container_style: "mrp_sale_save",
      pricing_container_size: 0,
      product_name_font_size: 0,
    })
    expect(state.override).toMatchObject({ image_scale_pct: 100 })
  })

  it("marks a product as removed while preserving its slot", () => {
    const removed = markProductRemoved(
      { ...makeDefaultProductState("prod-fresh-tomato", 0), layout: firstLayout },
      0
    )

    expect(removed.removed_from_flyer).toBe(true)
    expect(removed.hidden).toBe(false)
    expect(removed.slot_index).toBe(0)
    expect(removed.layout).toEqual(firstLayout)
  })

  it("inserts a product into an exact empty slot without moving other products", () => {
    const removedTomato = markProductRemoved(
      { ...makeDefaultProductState("prod-fresh-tomato", 0), layout: firstLayout },
      0
    )
    const oil = { ...makeDefaultProductState("prod-sunflower-oil", 1), layout: ninthLayout }

    const result = insertProductIntoSlot({
      productIds: ["prod-fresh-tomato", "prod-sunflower-oil"],
      productStates: [removedTomato, oil],
      productId: "prod-potato",
      slotIndex: 0,
    })

    expect(result.productIds).toEqual(["prod-potato", "prod-sunflower-oil"])
    expect(result.productStates.find((state) => state.productId === "prod-potato")).toMatchObject({
      productId: "prod-potato",
      slot_index: 0,
      removed_from_flyer: false,
      layout: firstLayout,
    })
    expect(result.productStates.find((state) => state.productId === "prod-sunflower-oil")?.layout).toEqual(ninthLayout)
  })

  it("swaps only the dragged product and target product", () => {
    const tomato = { ...makeDefaultProductState("prod-fresh-tomato", 0), layout: firstLayout }
    const oil = { ...makeDefaultProductState("prod-sunflower-oil", 1), layout: ninthLayout }
    const onion = makeDefaultProductState("prod-onion", 2)

    const result = swapProductSlots({
      productIds: ["prod-fresh-tomato", "prod-sunflower-oil", "prod-onion"],
      productStates: [tomato, oil, onion],
      sourceProductId: "prod-fresh-tomato",
      targetProductId: "prod-sunflower-oil",
    })

    expect(result.productIds).toEqual(["prod-sunflower-oil", "prod-fresh-tomato", "prod-onion"])
    expect(result.productStates.find((state) => state.productId === "prod-fresh-tomato")).toMatchObject({
      slot_index: 1,
      layout: ninthLayout,
    })
    expect(result.productStates.find((state) => state.productId === "prod-sunflower-oil")).toMatchObject({
      slot_index: 0,
      layout: firstLayout,
    })
    expect(result.productStates.find((state) => state.productId === "prod-onion")?.positionIndex).toBe(2)
  })
})
