import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ProductLibraryModal } from "@/components/editor/modals/ProductLibraryModal"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"

describe("ProductLibraryModal product state persistence", () => {
  beforeEach(() => {
    localStorage.clear()
    const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
    zones.productGrid.productIds = []
    zones.productGrid.productCount = 0
    useEditorStore.getState().init("product-library-test", zones, [])
    useEditorStore.getState().setProducts([])
  })

  it("creates a product state when adding a product without a specific slot", async () => {
    render(<ProductLibraryModal open onOpenChange={vi.fn()} />)

    fireEvent.click(screen.getByRole("button", { name: /Fresh Tomato/i }))

    await waitFor(() => {
      const state = useEditorStore.getState()
      expect(state.zones?.productGrid.productIds).toContain("prod-fresh-tomato")
      expect(state.productStates).toEqual([
        expect.objectContaining({
          productId: "prod-fresh-tomato",
          product_id: "prod-fresh-tomato",
          positionIndex: 0,
          slot_index: 0,
        }),
      ])
    })
  })
})
