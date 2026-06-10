import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"

import { ProductsEditor } from "@/components/editor/panels/ProductsEditor"
import { useEditorStore } from "@/lib/editor-store"
import { sampleProducts } from "@/lib/sample-data"
import { sampleTemplates } from "@/lib/sample-templates"

function productPanelZones() {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
  zones.productGrid.productIds = sampleProducts.slice(0, 1).map((product) => product.id)
  zones.productGrid.productCount = 1
  return zones
}

describe("ProductsEditor", () => {
  beforeEach(() => {
    useEditorStore.getState().init("products-panel-test", productPanelZones())
    useEditorStore.getState().setProducts(sampleProducts)
  })

  it("shows understandable labels and help for product price fields", () => {
    render(<ProductsEditor />)

    expect(screen.getByText("Product name")).toBeInTheDocument()
    expect(screen.getByText("Sale price")).toBeInTheDocument()
    expect(screen.getByTitle("Price customers will pay")).toBeInTheDocument()
    expect(screen.getByText("MRP")).toBeInTheDocument()
    expect(screen.getByTitle("Original printed price / regular price")).toBeInTheDocument()
    expect(screen.getByText("Unit")).toBeInTheDocument()
    expect(screen.getByTitle("Quantity shown under price")).toBeInTheDocument()
    expect(screen.getByPlaceholderText("e.g. Fresh Tomato")).toBeInTheDocument()
    expect(screen.getByPlaceholderText("45")).toBeInTheDocument()
    expect(screen.getByPlaceholderText("60")).toBeInTheDocument()
    expect(screen.getByPlaceholderText("1 kg, 500 g, 1 L, pack")).toBeInTheDocument()
  })

  it("moves price controls to a single global settings section", () => {
    render(<ProductsEditor />)

    expect(screen.queryByText("Use global price style")).not.toBeInTheDocument()
    expect(screen.getByText("Price Tag Settings")).toBeInTheDocument()
    expect(screen.getByText("Applies to all products on the flyer")).toBeInTheDocument()
    expect(screen.getByRole("switch", { name: "Show price" })).toBeInTheDocument()
    expect(screen.getByRole("switch", { name: "Show MRP" })).toBeInTheDocument()
    expect(screen.getByRole("switch", { name: "Show offer badge" })).toBeInTheDocument()

    fireEvent.click(screen.getByTestId("global-badge-type-percentage"))

    expect(useEditorStore.getState().zones?.pricing_settings?.offer_badge_type).toBe("percentage")
    expect(useEditorStore.getState().zones?.pricing_settings?.show_offer_badge).toBe(true)

    fireEvent.click(screen.getByTestId("global-badge-type-none"))

    expect(useEditorStore.getState().zones?.pricing_settings?.offer_badge_type).toBe("none")
    expect(useEditorStore.getState().zones?.pricing_settings?.show_offer_badge).toBe(false)
  })
})
