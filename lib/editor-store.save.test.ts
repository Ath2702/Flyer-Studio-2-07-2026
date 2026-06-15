import { waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const flyerDbMocks = vi.hoisted(() => ({
  saveFlyerToSupabase: vi.fn(),
  writeLocalFlyerDraftMetadata: vi.fn(() => true),
}))

vi.mock("@/lib/flyer-db", () => ({
  saveFlyerToSupabase: flyerDbMocks.saveFlyerToSupabase,
  writeLocalFlyerDraftMetadata: flyerDbMocks.writeLocalFlyerDraftMetadata,
}))

import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"
import type { ProductState } from "@/lib/types"

function zones() {
  return JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
}

describe("editor store remote save status", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    vi.useRealTimers()
    useEditorStore.getState().init("reset-test", zones(), [])
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("autosaves edited flyer state to Supabase and clears dirty only after server success", async () => {
    vi.useFakeTimers()
    flyerDbMocks.saveFlyerToSupabase.mockResolvedValue(true)
    const flyerId = "11111111-1111-4111-8111-111111111111"
    const productStates = [
      {
        productId: "prod-fresh-tomato",
        product_id: "prod-fresh-tomato",
        positionIndex: 0,
        slot_index: 0,
        override: { sale_price: 39 },
      } as ProductState,
    ]
    const draftZones = zones()
    draftZones.productGrid.grid_layout = {
      mode: "quick_layout",
      layout_id: "uniform-grid",
      columns: 1,
      rows: 1,
      cells: [{ slot_index: 0, x: 0, y: 0, w: 100, h: 100 }],
      updated_at: "2026-06-14T08:00:00.000Z",
    }
    draftZones.productGrid.gridBorderColor = "#123456"
    useEditorStore.getState().init(flyerId, draftZones, productStates)

    useEditorStore.getState().updateZones((current) => ({
      ...current,
      hero: { ...current.hero, headline: "Server Autosave Headline" },
      productGrid: { ...current.productGrid, cardBackground: "#abcdef" },
    }))

    expect(useEditorStore.getState().isDirty).toBe(true)
    expect(useEditorStore.getState().saveStatus).toBe("unsaved")
    expect(flyerDbMocks.saveFlyerToSupabase).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(900)
    await Promise.resolve()
    await Promise.resolve()

    expect(flyerDbMocks.saveFlyerToSupabase).toHaveBeenCalledWith(
      flyerId,
      expect.objectContaining({
        hero: expect.objectContaining({ headline: "Server Autosave Headline" }),
        productGrid: expect.objectContaining({
          cardBackground: "#abcdef",
          grid_layout: expect.objectContaining({ layout_id: "uniform-grid" }),
        }),
      }),
      productStates,
      expect.objectContaining({ reason: "autosave" })
    )
    expect(useEditorStore.getState().saveStatus).toBe("saved")
    expect(useEditorStore.getState().isDirty).toBe(false)
  })

  it("manual save returns success and clears dirty after the server save succeeds", async () => {
    flyerDbMocks.saveFlyerToSupabase.mockResolvedValue(true)
    const flyerId = "11111111-1111-4111-8111-111111111111"
    useEditorStore.getState().init(flyerId, zones(), [])
    useEditorStore.getState().updateZones((current) => ({
      ...current,
      hero: { ...current.hero, headline: "Manual Server Save" },
    }))

    const saved = await useEditorStore.getState().save()

    expect(saved).toBe(true)
    expect(flyerDbMocks.saveFlyerToSupabase).toHaveBeenCalledWith(
      flyerId,
      expect.objectContaining({ hero: expect.objectContaining({ headline: "Manual Server Save" }) }),
      [],
      expect.objectContaining({ reason: "manual" })
    )
    expect(useEditorStore.getState().isDirty).toBe(false)
    expect(useEditorStore.getState().saveStatus).toBe("saved")
  })

  it("keeps saved-local status when the Supabase flyer row is not updated", async () => {
    flyerDbMocks.saveFlyerToSupabase.mockResolvedValue(false)
    const productStates = [
      {
        productId: "prod-fresh-tomato",
        product_id: "prod-fresh-tomato",
        positionIndex: 0,
        slot_index: 0,
        override: {},
      } as ProductState,
    ]
    useEditorStore.getState().init("11111111-1111-4111-8111-111111111111", zones(), productStates)

    useEditorStore.getState().save()

    await waitFor(() => expect(flyerDbMocks.saveFlyerToSupabase).toHaveBeenCalledWith(
      "11111111-1111-4111-8111-111111111111",
      expect.any(Object),
      productStates,
      expect.objectContaining({ reason: "manual" })
    ))
    await waitFor(() => expect(useEditorStore.getState().saveStatus).toBe("saved-local"))
    expect(useEditorStore.getState().isDirty).toBe(true)
  })

  it("keeps dirty fallback state when server save throws after local fallback succeeds", async () => {
    flyerDbMocks.saveFlyerToSupabase.mockRejectedValue(new Error("network down"))
    const flyerId = "11111111-1111-4111-8111-111111111111"
    useEditorStore.getState().init(flyerId, zones(), [])
    useEditorStore.getState().updateProductState("prod-fresh-tomato", (state) => ({
      ...state,
      override: { ...state.override, name: "Local fallback tomato" },
    }))

    const saved = await useEditorStore.getState().save()

    expect(saved).toBe(false)
    expect(useEditorStore.getState().saveStatus).toBe("saved-local")
    expect(useEditorStore.getState().isDirty).toBe(true)
    expect(JSON.parse(localStorage.getItem(`shelfsnap_flyer_product_states_v1:${flyerId}`) ?? "[]")).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ override: expect.objectContaining({ name: "Local fallback tomato" }) }),
      ])
    )
  })
})
