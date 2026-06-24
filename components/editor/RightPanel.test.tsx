import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { RightPanel } from "@/components/editor/RightPanel"
import { useEditorStore, type ActiveTool } from "@/lib/editor-store"
import { sampleProducts } from "@/lib/sample-data"
import { sampleTemplates } from "@/lib/sample-templates"
import type { FlyerZones } from "@/lib/types"

function panelZones(productCount = 15): FlyerZones {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones)) as FlyerZones
  zones.productGrid.productIds = sampleProducts.slice(0, productCount).map((product) => product.id)
  zones.productGrid.productCount = productCount
  zones.productGrid.columns = 5
  return zones
}

describe("RightPanel universal canvas controls", () => {
  beforeEach(() => {
    localStorage.clear()
    useEditorStore.getState().init("right-panel-universal-controls", panelZones())
    useEditorStore.getState().setProducts(sampleProducts)
  })

  afterEach(() => {
    useEditorStore.getState().setGridEditing(false)
  })

  it.each<ActiveTool>(["templates", "products", "grid", "images", "text", "colors", "store"])(
    "shows canvas controls before the %s module content",
    async (tool) => {
      useEditorStore.getState().setActiveTool(tool)
      render(<RightPanel />)

      const canvasControls = await screen.findByTestId("universal-canvas-controls")
      const modulePanel = await screen.findByTestId(`panel-${tool}`, undefined, { timeout: 5000 })

      expect(canvasControls).toHaveTextContent("Canvas controls")
      expect(canvasControls.compareDocumentPosition(modulePanel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
  )

  it("keeps grid editing available above Load Basket in the Grid panel without duplicate lower toggles", async () => {
    useEditorStore.getState().setActiveTool("grid")
    render(<RightPanel />)

    const canvasControls = await screen.findByTestId("universal-canvas-controls")
    const loadBasket = await screen.findByText("Product Basket")

    expect(canvasControls.compareDocumentPosition(loadBasket) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByText("Enable Grid Edit Mode")).not.toBeInTheDocument()
  })

  it("toggles grid editing and applies quick layouts from non-grid modules without switching tools", async () => {
    useEditorStore.getState().setActiveTool("colors")
    render(<RightPanel />)

    fireEvent.click(await screen.findByRole("button", { name: "Edit grid" }))

    expect(useEditorStore.getState().isGridEditing).toBe(true)
    expect(useEditorStore.getState().activeTool).toBe("colors")
    expect(screen.getByText("Move and resize product cards directly on the flyer.")).toBeInTheDocument()

    fireEvent.change(screen.getByTestId("universal-grid-layout-select"), { target: { value: "railroad" } })

    expect(useEditorStore.getState().zones?.productGrid.grid_layout?.layout_id).toBe("railroad")
    expect(useEditorStore.getState().activeTool).toBe("colors")
  })

  it("disables grid editing until products are loaded", async () => {
    useEditorStore.getState().init("right-panel-empty-grid", panelZones(0))
    useEditorStore.getState().setProducts([])
    useEditorStore.getState().setActiveTool("images")
    render(<RightPanel />)

    await waitFor(() => expect(screen.getByTestId("universal-canvas-controls")).toBeInTheDocument())

    expect(screen.getByText("Load products to edit grid")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Edit grid" })).toBeDisabled()
    expect(screen.getByTestId("universal-grid-layout-select")).toBeDisabled()
  })
})
