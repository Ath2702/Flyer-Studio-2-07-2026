import { describe, expect, it } from "vitest"

import { visibleSlotProductIds } from "@/lib/flyer/grid-slots"
import { makeDefaultProductState } from "@/lib/flyer"
import type { ProductState } from "@/lib/types"

function state(productId: string, patch: Partial<ProductState>): ProductState {
  return {
    ...makeDefaultProductState(productId, 0),
    override: {},
    ...patch,
  }
}

describe("visibleSlotProductIds", () => {
  it("keeps all product ids when every state is visible", () => {
    const states = new Map<string, ProductState>([
      ["p1", state("p1", {})],
      ["p2", state("p2", {})],
    ])

    expect(visibleSlotProductIds(["p1", "p2"], states, () => ["fallback"])).toEqual(["p1", "p2"])
  })

  it("filters removed and hidden product ids while preserving order", () => {
    const states = new Map<string, ProductState>([
      ["p1", state("p1", { removed_from_flyer: true })],
      ["p3", state("p3", { hidden: true })],
    ])

    expect(visibleSlotProductIds(["p1", "p2", "p3", "p4"], states, () => ["fallback"])).toEqual(["p2", "p4"])
  })

  it("returns an empty list when all product ids are removed", () => {
    const states = new Map<string, ProductState>([
      ["p1", state("p1", { removed_from_flyer: true })],
      ["p2", state("p2", { hidden: true })],
    ])

    expect(visibleSlotProductIds(["p1", "p2"], states, () => ["fallback"])).toEqual([])
  })

  it("uses the fallback ids when the grid has no product ids", () => {
    const states = new Map<string, ProductState>([
      ["fallback-2", state("fallback-2", { removed_from_flyer: true })],
    ])

    expect(visibleSlotProductIds([], states, () => ["fallback-1", "fallback-2"])).toEqual(["fallback-1"])
  })
})
