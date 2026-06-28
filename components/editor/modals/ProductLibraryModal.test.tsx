import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ProductLibraryModal } from "@/components/editor/modals/ProductLibraryModal"
import { useEditorStore } from "@/lib/editor-store"
import { sampleTemplates } from "@/lib/sample-templates"

vi.mock("@/components/product-lookup/ProductLookupDialog", () => ({
  ProductLookupDialog: ({ open, onPick }: {
    open: boolean
    onPick?: (pick: { id: string; display_name: string; image_url: string; thumb_url?: string | null; price: number | null; mrp: number | null }) => void
  }) =>
    open ? (
      <div data-testid="mock-product-lookup">
        <button
          type="button"
          onClick={() =>
            onPick?.({
              id: "tata-tea-premium",
              display_name: "Tata Tea Premium",
              image_url: "/bank/tata-tea.png",
              thumb_url: "/bank/tata-tea-thumb.webp",
              price: 45,
              mrp: 55,
            })
          }
        >
          Pick image-bank result
        </button>
      </div>
    ) : null,
}))

describe("ProductLibraryModal product state persistence", () => {
  beforeEach(() => {
    localStorage.clear()
    const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
    zones.productGrid.productIds = []
    zones.productGrid.productCount = 0
    useEditorStore.getState().init("product-library-test", zones, [])
    useEditorStore.getState().setProducts([])
  })

  it("uses the image-bank lookup instead of the local sample product list", async () => {
    render(<ProductLibraryModal open onOpenChange={vi.fn()} />)

    expect(await screen.findByTestId("mock-product-lookup")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Fresh Tomato/i })).not.toBeInTheDocument()
  })

  it("creates a correctly shaped image-bank product state when adding without a specific slot", async () => {
    const onOpenChange = vi.fn()
    render(<ProductLibraryModal open onOpenChange={onOpenChange} />)

    fireEvent.click(screen.getByRole("button", { name: "Pick image-bank result" }))

    await waitFor(() => {
      const state = useEditorStore.getState()
      expect(state.zones?.productGrid.productIds).toContain("bank-tata-tea-premium")
      expect(state.products).toContainEqual(expect.objectContaining({
        id: "bank-tata-tea-premium",
        name: "Tata Tea Premium",
        image_url: "/bank/tata-tea.png",
        sale_price: 45,
        regular_price: 55,
        image_bank_id: "tata-tea-premium",
      }))
      expect(state.productStates).toEqual([
        expect.objectContaining({
          productId: "bank-tata-tea-premium",
          product_id: "bank-tata-tea-premium",
          positionIndex: 0,
          slot_index: 0,
        }),
      ])
      expect(onOpenChange).toHaveBeenCalledWith(false)
    })
  })

  it("inserts an image-bank pick into the requested empty slot", async () => {
    const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
    zones.productGrid.productIds = ["existing-product", ""]
    zones.productGrid.productCount = 2
    useEditorStore.getState().init("product-library-slot-test", zones, [])
    useEditorStore.getState().setProducts([{ id: "existing-product", name: "Existing Product", sale_price: 10, regular_price: null }])

    render(<ProductLibraryModal open onOpenChange={vi.fn()} slotIndex={1} />)

    fireEvent.click(screen.getByRole("button", { name: "Pick image-bank result" }))

    await waitFor(() => {
      const state = useEditorStore.getState()
      expect(state.zones?.productGrid.productIds).toEqual(["existing-product", "bank-tata-tea-premium"])
      expect(state.zones?.productGrid.productCount).toBe(2)
      expect(state.productStates).toContainEqual(expect.objectContaining({
        productId: "bank-tata-tea-premium",
        positionIndex: 1,
        slot_index: 1,
      }))
    })
  })
})
