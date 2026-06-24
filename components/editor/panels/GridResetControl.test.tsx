import { fireEvent, render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { GridEditor } from "@/components/editor/panels/GridEditor"
import { useEditorStore } from "@/lib/editor-store"
import { makeDefaultProductState } from "@/lib/flyer"
import { getQuickGridLayout } from "@/lib/grid-layouts"
import { sampleProducts } from "@/lib/sample-data"
import { sampleTemplates } from "@/lib/sample-templates"
import type { FlyerZones } from "@/lib/types"

function gridPanelZones() {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones)) as FlyerZones
  zones.productGrid.productIds = sampleProducts.slice(0, 15).map((product) => product.id)
  zones.productGrid.productCount = 15
  return zones
}

describe("GridEditor Reset grid", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
    useEditorStore.getState().init("grid-reset-control-test", gridPanelZones())
    useEditorStore.getState().setProducts(sampleProducts)
  })

  it("shows a Reset grid button in Grid controls and asks for confirmation", async () => {
    render(<GridEditor />)

    fireEvent.click(screen.getByTestId("reset-grid-button"))

    const dialog = await screen.findByRole("alertdialog")
    expect(within(dialog).getByText("Reset product grid?")).toBeInTheDocument()
    expect(within(dialog).getByText("This will reset product card positions and sizes for the current grid layout. Products, colors, prices, and image settings will stay the same.")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Reset grid" })).toBeInTheDocument()
  })

  it("resets only product grid card layout overrides while preserving flyer content and style settings", async () => {
    const zones = gridPanelZones()
    const bannerLayout = getQuickGridLayout("banner-breaker", 15)
    zones.productGrid.grid_layout = {
      ...bannerLayout,
      mode: "freeform",
      base_layout_id: "banner-breaker",
      cells: bannerLayout.cells,
    }
    zones.productGrid.product_image_position = { x: 9, y: -7 }
    zones.productGrid.imageScale = 1.25
    zones.productGrid.productAreaBackground = "#123456"
    zones.productGrid.globalCardBackground = "#ABCDEF"
    zones.footer.backgroundColor = "#102030"
    zones.pricing_settings = {
      ...zones.pricing_settings!,
      price_block_position: { x: 18, y: 24 },
      price_badge_color: "#654321",
    }
    const productStates = zones.productGrid.productIds.map((productId, index) => ({
      ...makeDefaultProductState(productId, index),
      image_offset_x: index === 0 ? 11 : 0,
      layout: index === 0 ? { x: 88, y: 77, w: 222, h: 111, col: 2, row: 1, col_span: 2, row_span: 1 } : null,
    }))
    useEditorStore.getState().init("grid-editor-reset-grid-test", zones, productStates)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<GridEditor />)

    fireEvent.click(screen.getByTestId("reset-grid-button"))
    const dialog = await screen.findByRole("alertdialog")
    fireEvent.click(within(dialog).getByRole("button", { name: "Reset grid" }))

    const state = useEditorStore.getState()
    const resetZones = state.zones
    expect(resetZones?.productGrid.productIds).toEqual(zones.productGrid.productIds)
    expect(resetZones?.productGrid.grid_layout).toMatchObject({
      mode: "quick_layout",
      layout_id: "banner-breaker",
      columns: bannerLayout.columns,
      rows: bannerLayout.rows,
    })
    expect(resetZones?.productGrid.grid_layout?.cells).toEqual(bannerLayout.cells)
    expect(state.productStates.filter((productState) => zones.productGrid.productIds.includes(productState.productId)).every((productState) => productState.layout == null)).toBe(true)

    expect(resetZones?.pricing_settings?.price_block_position).toEqual({ x: 18, y: 24 })
    expect(resetZones?.pricing_settings?.price_badge_color).toBe("#654321")
    expect(resetZones?.productGrid.product_image_position).toEqual({ x: 9, y: -7 })
    expect(resetZones?.productGrid.imageScale).toBe(1.25)
    expect(resetZones?.productGrid.productAreaBackground).toBe("#123456")
    expect(resetZones?.productGrid.globalCardBackground).toBe("#ABCDEF")
    expect(resetZones?.footer.backgroundColor).toBe("#102030")
    expect(state.productStates.find((productState) => productState.productId === zones.productGrid.productIds[0])?.image_offset_x).toBe(11)
    expect(state.isDirty).toBe(true)
  })
})
