import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"

import { ColorEditor } from "@/components/editor/panels/ColorEditor"
import { useEditorStore } from "@/lib/editor-store"
import { normalizePricingSettings } from "@/lib/discount"
import { sampleTemplates } from "@/lib/sample-templates"
import type { FlyerZones } from "@/lib/types"

function cloneZones(): FlyerZones {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones)) as FlyerZones
  zones.pricing_settings = normalizePricingSettings(zones.pricing_settings, zones.productGrid)
  zones.productGrid.productIds = ["prod-fresh-tomato", "prod-onion"]
  zones.productGrid.productCount = 2
  return zones
}

describe("ColorEditor", () => {
  beforeEach(() => {
    useEditorStore.getState().init("color-editor-test", cloneZones())
  })

  it("updates pricing settings and legacy grid aliases for badge colors", () => {
    render(<ColorEditor />)

    fireEvent.change(screen.getByLabelText("Price badge color swatch"), { target: { value: "#123456" } })
    fireEvent.change(screen.getByLabelText("Discount badge color swatch"), { target: { value: "#234567" } })
    fireEvent.change(screen.getByLabelText("MRP badge color swatch"), { target: { value: "#345678" } })

    const zones = useEditorStore.getState().zones
    expect(zones?.pricing_settings?.price_badge_color).toBe("#123456")
    expect(zones?.pricing_settings?.offer_badge_color).toBe("#234567")
    expect(zones?.pricing_settings?.mrp_badge_color).toBe("#345678")
    expect(zones?.productGrid.priceBadgeColor).toBe("#123456")
    expect(zones?.productGrid.discountBadgeBg).toBe("#234567")
    expect(zones?.productGrid.cardBackground).not.toBe("#345678")
  })

  it("updates product area, all-card, grid border, and footer colors", () => {
    render(<ColorEditor />)

    fireEvent.change(screen.getByLabelText("Product area background color swatch"), { target: { value: "#ECFDF5" } })
    fireEvent.change(screen.getByLabelText("Card background (applies to all) swatch"), { target: { value: "#FFF7ED" } })
    fireEvent.change(screen.getByLabelText("Grid border color swatch"), { target: { value: "#5EEAD4" } })
    fireEvent.change(screen.getByLabelText("Footer background color swatch"), { target: { value: "#134E4A" } })

    const zones = useEditorStore.getState().zones
    expect(zones?.productGrid.productAreaBackground).toBe("#ECFDF5")
    expect(zones?.productGrid.globalCardBackground).toBe("#FFF7ED")
    expect(zones?.productGrid.gridBorderColor).toBe("#5EEAD4")
    expect(zones?.footer.backgroundColor).toBe("#134E4A")
  })

  it("updates the visible global card background when editing AI flyer product card color", () => {
    const aiZones = cloneZones()
    aiZones.templateSlug = "ai-lab-generated"
    aiZones.productGrid.cardBackground = "#FFF7ED"
    aiZones.productGrid.globalCardBackground = "#FFF7ED"
    useEditorStore.getState().init("color-editor-ai-test", aiZones)

    render(<ColorEditor />)

    fireEvent.change(screen.getByLabelText("Product card background color swatch"), { target: { value: "#ECFDF5" } })

    const zones = useEditorStore.getState().zones
    expect(zones?.productGrid.cardBackground).toBe("#ECFDF5")
    expect(zones?.productGrid.globalCardBackground).toBe("#ECFDF5")
  })

  it("shows compact chips for the generated flyer palette roles", () => {
    render(<ColorEditor />)

    expect(screen.getByTestId("palette-chip-grid")).toBeInTheDocument()
    expect(screen.getByTestId("palette-chip-footer")).toBeInTheDocument()
    expect(screen.getByTestId("palette-chip-price-badge")).toBeInTheDocument()
    expect(screen.getByTestId("palette-chip-date-badge")).toBeInTheDocument()
  })
})
