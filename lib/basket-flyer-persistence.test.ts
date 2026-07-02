import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Mock the persistence + side-effect deps so we can exercise the real editor
// store + real loadBasketIntoEditor flow and assert what reaches the flyer row.
const flyerDbMocks = vi.hoisted(() => ({
  saveFlyerToSupabase: vi.fn(),
  writeLocalFlyerDraftMetadata: vi.fn(() => true),
  loadFlyerFromSupabase: vi.fn(),
}))

vi.mock("@/lib/flyer-db", () => ({
  saveFlyerToSupabase: flyerDbMocks.saveFlyerToSupabase,
  writeLocalFlyerDraftMetadata: flyerDbMocks.writeLocalFlyerDraftMetadata,
  loadFlyerFromSupabase: flyerDbMocks.loadFlyerFromSupabase,
}))

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    message: vi.fn(),
    loading: vi.fn(() => "toast-id"),
    dismiss: vi.fn(),
  }),
}))

vi.mock("@/lib/basket-storage", () => ({
  rememberRecentBasket: vi.fn(),
}))

import { useEditorStore } from "@/lib/editor-store"
import { loadBasketIntoEditor } from "@/lib/load-basket-into-editor"
import { sampleProducts } from "@/lib/sample-data"
import { sampleTemplates } from "@/lib/sample-templates"
import type { BasketSummary } from "@/lib/baskets"
import type { ProductState } from "@/lib/types"

const FLYER_ID = "11111111-1111-4111-8111-111111111111"

function zones() {
  return JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
}

function makeBasketItems(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `item-${index + 1}`,
    basket_id: "basket-1",
    product_name: `Basket Product ${index + 1}`,
    price: 10 + index,
    mrp: 20 + index,
    unit: `${index + 1} kg`,
    image_url: `https://cdn.example.com/p${index + 1}.png`,
  }))
}

function storeActions() {
  const state = useEditorStore.getState()
  return {
    setProducts: state.setProducts,
    setProductStates: state.setProductStates,
    updateZones: state.updateZones,
    save: state.save,
  }
}

const basketSummary = { id: "basket-1", name: "Diwali Basket" } as unknown as BasketSummary

function mockBasketFetch(items: ReturnType<typeof makeBasketItems>) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ({ basket: { id: "basket-1", items } }) })) as unknown as typeof fetch
  )
}

describe("basket → flyer product_states persistence", () => {
  beforeEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.clearAllMocks()
    localStorage.clear()
    flyerDbMocks.saveFlyerToSupabase.mockResolvedValue(true)
    flyerDbMocks.writeLocalFlyerDraftMetadata.mockReturnValue(true)
    useEditorStore.getState().init(FLYER_ID, zones(), [])
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    localStorage.clear()
    useEditorStore.getState().init("reset-test", zones(), [])
    vi.clearAllMocks()
  })

  it("writes all 15 basket products into product_states (in slot order) and persists them to the flyer row immediately", async () => {
    const items = makeBasketItems(15)
    mockBasketFetch(items)

    const ok = await loadBasketIntoEditor(basketSummary, storeActions())
    expect(ok).toBe(true)

    const states = useEditorStore.getState().productStates
    // 1) 15 products, same order as the basket.
    expect(states).toHaveLength(15)
    expect(states.map((s) => s.positionIndex)).toEqual(Array.from({ length: 15 }, (_, i) => i))
    // 2) Full product data preserved per slot (name/sale/mrp/unit/image).
    expect(states[0].override).toMatchObject({
      name: "Basket Product 1",
      sale_price: 10,
      regular_price: 20,
      unit: "1 kg",
      image_url: "https://cdn.example.com/p1.png",
    })
    expect(states[14].override).toMatchObject({ name: "Basket Product 15", sale_price: 24 })
    // 3) Grid slot ids reflect the basket, not the demo/template products.
    expect(useEditorStore.getState().zones?.productGrid.productIds).toHaveLength(15)
    expect(useEditorStore.getState().zones?.productGrid.productIds.every((id) => id.startsWith("basket-"))).toBe(true)

    // 4) Persisted to flyers.product_states immediately (not 800ms autosave).
    expect(flyerDbMocks.saveFlyerToSupabase).toHaveBeenCalledTimes(1)
    const [, , savedStates] = flyerDbMocks.saveFlyerToSupabase.mock.calls[0]
    expect(savedStates).toHaveLength(15)
    expect((savedStates as ProductState[])[7].override.name).toBe("Basket Product 8")
    expect(useEditorStore.getState().saveStatus).toBe("saved")
  })

  it.each([
    { count: 6, columns: 3, rows: 2 },
    { count: 8, columns: 4, rows: 2 },
    { count: 12, columns: 6, rows: 2 },
  ])("reflows a $count-product basket into a balanced $columns x $rows grid", async ({ count, columns, rows }) => {
    const items = makeBasketItems(count)
    mockBasketFetch(items)

    const ok = await loadBasketIntoEditor(basketSummary, storeActions())
    expect(ok).toBe(true)

    const grid = useEditorStore.getState().zones?.productGrid
    const layout = grid?.grid_layout
    expect(grid?.productCount).toBe(count)
    expect(grid?.productIds).toHaveLength(count)
    expect(layout).toMatchObject({
      mode: "uniform",
      layout_id: "uniform-grid",
      columns,
      rows,
    })
    expect(layout?.cells).toHaveLength(count)
    expect(layout?.cells.map((cell) => cell.slot_index)).toEqual(Array.from({ length: count }, (_, index) => index))
    expect(layout?.cells.filter((cell) => cell.y === 0)).toHaveLength(columns)
    expect(layout?.cells.filter((cell) => cell.y === 1 / rows)).toHaveLength(count - columns)
    layout?.cells.forEach((cell) => {
      expect(cell.w).toBeCloseTo(1 / columns)
      expect(cell.h).toBeCloseTo(1 / rows)
    })
  })

  it("enriches loaded basket products with Marathi catalog names and units when available", async () => {
    const catalogProduct = sampleProducts[0]
    const items = [{
      ...makeBasketItems(1)[0],
      product_name: catalogProduct.name,
      unit: catalogProduct.unit ?? "",
    }]
    mockBasketFetch(items)

    const ok = await loadBasketIntoEditor(basketSummary, storeActions())
    expect(ok).toBe(true)

    const [loadedProduct] = useEditorStore.getState().products
    expect(loadedProduct.name).toBe(catalogProduct.name)
    expect(loadedProduct.name_mr).toBe(catalogProduct.name_mr)
    expect(loadedProduct.unit_mr).toBe(catalogProduct.unit_mr)
  })

  it("still persists product_states to the flyer row when localStorage is full (quota)", async () => {
    const items = makeBasketItems(15)
    mockBasketFetch(items)
    // Simulate a full localStorage so the local draft write throws.
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError")
    })

    const ok = await loadBasketIntoEditor(basketSummary, storeActions())
    expect(ok).toBe(true)

    // The remote save MUST still be attempted with the 15 basket states so they
    // are never lost just because the local cache is full.
    expect(flyerDbMocks.saveFlyerToSupabase).toHaveBeenCalledTimes(1)
    const [, , savedStates] = flyerDbMocks.saveFlyerToSupabase.mock.calls[0]
    expect(savedStates).toHaveLength(15)
    expect(useEditorStore.getState().saveStatus).toBe("saved")
  })

  it("does not overwrite saved basket products with template/demo products on reload", async () => {
    // Build the product_states a basket save would have written.
    const items = makeBasketItems(15)
    mockBasketFetch(items)
    await loadBasketIntoEditor(basketSummary, storeActions())
    const savedStates = useEditorStore.getState().productStates

    // Reset to a fresh flyer that defaults to the template/demo, then hydrate
    // from the "remote" product_states (what loadFlyerFromSupabase returns).
    useEditorStore.getState().init(FLYER_ID, zones(), [])
    expect(useEditorStore.getState().productStates).toHaveLength(0)

    useEditorStore.getState().init(FLYER_ID, zones(), savedStates)
    const reloaded = useEditorStore.getState().productStates
    expect(reloaded).toHaveLength(15)
    expect(reloaded.every((s) => s.productId.startsWith("basket-"))).toBe(true)
    expect(reloaded[0].override.name).toBe("Basket Product 1")
    // No sample/demo product ids leaked into the reloaded states.
    expect(reloaded.some((s) => s.productId.startsWith("prod-"))).toBe(false)
  })
})
