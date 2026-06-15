import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { GridEditor } from "@/components/editor/panels/GridEditor"
import { useEditorStore } from "@/lib/editor-store"
import { QUICK_GRID_LAYOUTS, getQuickGridLayout } from "@/lib/grid-layouts"
import { sampleProducts } from "@/lib/sample-data"
import { sampleTemplates } from "@/lib/sample-templates"

function gridPanelZones() {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
  zones.productGrid.productIds = sampleProducts.slice(0, 15).map((product) => product.id)
  zones.productGrid.productCount = 15
  return zones
}

describe("GridEditor quick layouts", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
    useEditorStore.getState().init("grid-editor-quick-layout-test", gridPanelZones())
    useEditorStore.getState().setProducts(sampleProducts)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("shows quick layout tiles and applies a selected layout without mutating products", () => {
    render(<GridEditor />)

    expect(screen.getByText("Quick Layouts")).toBeInTheDocument()
    expect(screen.getByText("Click a pattern to instantly arrange your products.")).toBeInTheDocument()
    expect(screen.getByTestId("quick-layout-tile-hero-top-left")).toBeInTheDocument()
    expect(screen.getByTestId("quick-layout-tile-uniform-grid")).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByTestId("applied-quick-layout-label")).toHaveTextContent("Applied: Uniform Grid")

    const beforeProducts = useEditorStore.getState().products.map((product) => ({ ...product }))
    fireEvent.click(screen.getByTestId("quick-layout-tile-hero-top-left"))

    const gridLayout = useEditorStore.getState().zones?.productGrid.grid_layout
    expect(gridLayout?.mode).toBe("quick_layout")
    expect(gridLayout?.layout_id).toBe("hero-top-left")
    expect(gridLayout?.cells).toHaveLength(15)
    expect(useEditorStore.getState().products).toEqual(beforeProducts)
    expect(screen.getByTestId("quick-layout-tile-hero-top-left")).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByTestId("applied-quick-layout-label")).toHaveTextContent("Applied: Hero Top-Left")
  })

  it("offers undo for the last applied quick layout", () => {
    render(<GridEditor />)

    fireEvent.click(screen.getByTestId("quick-layout-tile-center-stage"))
    expect(useEditorStore.getState().zones?.productGrid.grid_layout?.layout_id).toBe("center-stage")

    fireEvent.click(screen.getByRole("button", { name: "Undo last layout" }))

    expect(useEditorStore.getState().zones?.productGrid.grid_layout?.layout_id).toBe("uniform-grid")
    expect(screen.getByTestId("applied-quick-layout-label")).toHaveTextContent("Applied: Uniform Grid")
  })

  it("preserves a saved quick layout after editor re-initialization", () => {
    const zones = gridPanelZones()
    zones.productGrid.grid_layout = getQuickGridLayout("mosaic", 15)
    useEditorStore.getState().init("grid-editor-saved-layout-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<GridEditor />)

    expect(useEditorStore.getState().zones?.productGrid.grid_layout?.layout_id).toBe("mosaic")
    expect(screen.getByTestId("quick-layout-tile-mosaic")).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByTestId("applied-quick-layout-label")).toHaveTextContent("Applied: Mosaic")
  })

  it("falls back to Uniform Grid when a saved quick layout is invalid", () => {
    const zones = gridPanelZones()
    zones.productGrid.grid_layout = {
      mode: "quick_layout",
      layout_id: "not-a-layout",
      columns: 2,
      rows: 2,
      updated_at: "2026-06-14T00:00:00.000Z",
      cells: [
        { slot_index: 0, x: 0, y: 0, w: 0.5, h: 0.5 },
        { slot_index: 1, x: 0.5, y: 0, w: 0.5, h: 0.5 },
      ],
    }
    useEditorStore.getState().init("grid-editor-invalid-layout-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<GridEditor />)

    expect(useEditorStore.getState().zones?.productGrid.grid_layout?.layout_id).toBe("uniform-grid")
    expect(useEditorStore.getState().zones?.productGrid.grid_layout?.cells).toHaveLength(15)
    expect(screen.getByTestId("quick-layout-tile-uniform-grid")).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByTestId("applied-quick-layout-label")).toHaveTextContent("Applied: Uniform Grid")
  })

  it("applies every quick layout tile to the canvas state", () => {
    render(<GridEditor />)

    for (const layout of QUICK_GRID_LAYOUTS) {
      fireEvent.click(screen.getByTestId(`quick-layout-tile-${layout.id}`))

      const gridLayout = useEditorStore.getState().zones?.productGrid.grid_layout
      expect(gridLayout?.layout_id).toBe(layout.id)
      expect(gridLayout?.cells).toHaveLength(15)
      expect(screen.getByTestId(`quick-layout-tile-${layout.id}`)).toHaveAttribute("aria-pressed", "true")
      expect(screen.getByTestId("applied-quick-layout-label")).toHaveTextContent(`Applied: ${layout.label}`)
    }
  })

  it("renders accessible helper text and clear 15-product preview cells for every quick layout tile", () => {
    render(<GridEditor />)

    const helpers = {
      "uniform-grid": "Best for clean 15-product flyers",
      "hero-top-left": "Highlight one main product",
      "center-stage": "Feature one product in the middle",
      "twin-peaks": "Highlight two products",
      "banner-breaker": "Adds a strong horizontal feature",
      "mosaic": "Magazine-style mixed sizes",
      "footer-feature": "Feature product near bottom",
      "magazine-zigzag": "Dynamic zigzag arrangement",
      "checkerboard": "Balanced alternating layout",
      "railroad": "Strong column layout",
    } as const

    for (const layout of QUICK_GRID_LAYOUTS) {
      const tile = screen.getByRole("button", { name: new RegExp(`${layout.label}.*${helpers[layout.id]}`, "i") })
      const preview = screen.getByTestId(`quick-layout-preview-${layout.id}`)

      expect(tile).toBeInTheDocument()
      expect(screen.getByText(helpers[layout.id])).toBeInTheDocument()
      expect(preview).toHaveAttribute("aria-hidden", "true")
      expect(screen.getAllByTestId(new RegExp(`quick-layout-preview-cell-${layout.id}-`))).toHaveLength(15)
    }
  })

  it("previews card background drag color without saving every movement", () => {
    vi.useFakeTimers()
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      window.setTimeout(() => callback(performance.now()), 16)
    )
    vi.stubGlobal("cancelAnimationFrame", (handle: number) => window.clearTimeout(handle))
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem")
    render(<GridEditor />)

    const swatch = screen.getByLabelText("Card background color swatch")
    fireEvent.pointerDown(swatch)
    fireEvent.change(swatch, { target: { value: "#123456" } })
    fireEvent.change(swatch, { target: { value: "#234567" } })
    fireEvent.change(swatch, { target: { value: "#345678" } })

    expect(setItemSpy).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(16)
    })

    expect(useEditorStore.getState().zones?.productGrid.globalCardBackground).toBe("#345678")
    expect(setItemSpy).not.toHaveBeenCalled()
  })

  it("commits the final card background once when the drag ends", () => {
    vi.useFakeTimers()
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      window.setTimeout(() => callback(performance.now()), 16)
    )
    vi.stubGlobal("cancelAnimationFrame", (handle: number) => window.clearTimeout(handle))
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem")
    render(<GridEditor />)

    const swatch = screen.getByLabelText("Card background color swatch")
    fireEvent.pointerDown(swatch)
    fireEvent.change(swatch, { target: { value: "#123456" } })
    fireEvent.change(swatch, { target: { value: "#234567" } })
    fireEvent.change(swatch, { target: { value: "#345678" } })

    act(() => {
      vi.advanceTimersByTime(16)
    })
    fireEvent.pointerUp(swatch)

    const zoneWrites = setItemSpy.mock.calls.filter(([key]) =>
      String(key).startsWith("shelfsnap_flyer_zones_v1:")
    )
    expect(zoneWrites).toHaveLength(1)
    expect(JSON.parse(localStorage.getItem("shelfsnap_flyer_zones_v1:grid-editor-quick-layout-test") ?? "{}").productGrid.globalCardBackground).toBe("#345678")
  })
})
