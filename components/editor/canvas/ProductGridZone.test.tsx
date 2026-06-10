import { render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ProductGridZone } from "@/components/editor/canvas/ProductGridZone"
import { useEditorStore } from "@/lib/editor-store"
import { sampleProducts } from "@/lib/sample-data"
import { sampleTemplates } from "@/lib/sample-templates"

function demoZonesWithFifteenProducts() {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
  zones.productGrid.columns = 5
  zones.productGrid.productCount = 15
  zones.productGrid.productIds = sampleProducts.slice(0, 15).map((product) => product.id)
  return zones
}

describe("ProductGridZone", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    )
    useEditorStore.getState().init("product-grid-zone-test", demoZonesWithFifteenProducts())
    useEditorStore.getState().setProducts(sampleProducts)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("constrains normal product rows so the third row stays inside the grid zone", () => {
    const { container } = render(<ProductGridZone />)
    const slotsGrid = container.querySelector<HTMLElement>('[style*="grid-template-columns"]')

    expect(slotsGrid).not.toBeNull()
    expect(slotsGrid).toHaveStyle({
      gridTemplateRows: "repeat(3, minmax(0, 1fr))",
      gridAutoRows: "minmax(0, 1fr)",
    })

    const productSlots = Array.from(slotsGrid!.children)
    expect(productSlots).toHaveLength(15)
    expect(productSlots.every((slot) => slot.classList.contains("min-h-0"))).toBe(true)
  })

  it("applies flyer-level MRP and offer badge visibility to every product", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.pricing_settings = {
      show_price: true,
      show_mrp: false,
      show_offer_badge: false,
      offer_badge_type: "save",
      price_tag_style: "mrp_sale_save",
      price_position: "top-left",
      mrp_position: "left_block",
      offer_badge_position: "top-right",
      price_badge_color: "#ED1648",
      mrp_badge_color: "#F97316",
      offer_badge_color: "#15803D",
      lock_price_positions: true,
      price_badge_size: 0,
      mrp_badge_size: 0,
      offer_badge_size: 0,
    }
    useEditorStore.getState().init("global-pricing-grid-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    const { queryByText } = render(<ProductGridZone />)

    expect(queryByText("MRP")).toBeNull()
    expect(queryByText("Save")).toBeNull()
  })
})
