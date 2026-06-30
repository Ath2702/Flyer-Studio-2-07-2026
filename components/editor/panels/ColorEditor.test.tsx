import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ColorEditor } from "@/components/editor/panels/ColorEditor"
import { useEditorStore } from "@/lib/editor-store"
import { normalizePricingSettings } from "@/lib/discount"
import { sampleProducts } from "@/lib/sample-data"
import { sampleTemplates } from "@/lib/sample-templates"
import type { FlyerZones } from "@/lib/types"

function cloneZones(): FlyerZones {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones)) as FlyerZones
  zones.pricing_settings = normalizePricingSettings(zones.pricing_settings, zones.productGrid)
  zones.productGrid.productIds = ["prod-fresh-tomato", "prod-onion"]
  zones.productGrid.productCount = 2
  return zones
}

function commitSwatch(label: string, value: string) {
  const swatch = screen.getByLabelText(`${label} swatch`)
  fireEvent.pointerDown(swatch)
  fireEvent.change(swatch, { target: { value } })
  fireEvent.pointerUp(swatch)
}

function mockAnimationFrame() {
  const callbacks: FrameRequestCallback[] = []
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callbacks.push(callback)
    return callbacks.length
  })
  vi.stubGlobal("cancelAnimationFrame", vi.fn())

  return () => {
    const pending = callbacks.splice(0)
    pending.forEach((callback) => callback(0))
  }
}

describe("ColorEditor", () => {
  beforeEach(() => {
    localStorage.clear()
    useEditorStore.getState().init("color-editor-test", cloneZones())
    useEditorStore.getState().setProducts([])
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("updates pricing settings and legacy grid aliases for badge colors", () => {
    render(<ColorEditor />)

    commitSwatch("Price badge color", "#123456")
    commitSwatch("Sale price text color", "#FAFAFA")
    commitSwatch("Discount badge color", "#234567")
    commitSwatch("MRP badge color", "#345678")

    const zones = useEditorStore.getState().zones
    expect(zones?.pricing_settings?.price_badge_color).toBe("#123456")
    expect(zones?.pricing_settings?.price_text_color).toBe("#FAFAFA")
    expect(zones?.pricing_settings?.offer_badge_color).toBe("#234567")
    expect(zones?.pricing_settings?.mrp_badge_color).toBe("#345678")
    expect(zones?.productGrid.priceBadgeColor).toBe("#123456")
    expect(zones?.productGrid.discountBadgeBg).toBe("#234567")
    expect(zones?.productGrid.cardBackground).not.toBe("#345678")
  })

  it("updates grid, all-card, and footer colors without exposing divider controls", () => {
    render(<ColorEditor />)

    commitSwatch("Footer background color", "#134E4A")
    commitSwatch("Grid color", "#ECFDF5")
    commitSwatch("Product card background color", "#FFF7ED")

    const zones = useEditorStore.getState().zones
    expect(zones?.productGrid.productAreaBackground).toBe("#ECFDF5")
    expect(zones?.productGrid.productAreaBackgroundOverride).toBe(true)
    expect(zones?.productGrid.productAreaBackgroundManualOverride).toBe(true)
    expect(zones?.productGrid.globalCardBackground).toBe("#FFF7ED")
    expect(zones?.footer.backgroundColor).toBe("#134E4A")
    expect(zones?.footer.footerBackgroundManualOverride).toBe(true)
    expect(screen.queryByLabelText("Product card border/divider color swatch")).toBeNull()
  })

  it("updates product card and product name backgrounds independently", () => {
    useEditorStore.getState().setProducts(sampleProducts.slice(0, 2))
    render(<ColorEditor />)

    commitSwatch("Product card background color", "#FFF7ED")
    commitSwatch("Product name background color", "#FEF3C7")

    const zones = useEditorStore.getState().zones
    expect(zones?.productGrid.globalCardBackground).toBe("#FFF7ED")
    expect(zones?.productGrid.cardBackground).toBe("#FFF7ED")
    expect(zones?.productGrid.productNameBackground).toBe("#FEF3C7")
  })

  it("organizes color editing into Flyer Palette, Product Text, Price & Badge, and Reset sections", () => {
    useEditorStore.getState().setProducts(sampleProducts.slice(0, 2))
    render(<ColorEditor />)

    // Section ownership: all global color controls live in the Colors module.
    expect(screen.getByTestId("colors-panel-title")).toHaveClass("text-emerald-600")
    expect(screen.getByTestId("color-edit-mode-title")).toHaveClass("text-emerald-600")
    expect(screen.getByTestId("auto-palette-title")).toHaveClass("text-emerald-600")
    expect(screen.getByTestId("flyer-palette-title")).toHaveClass("text-emerald-600")
    expect(screen.getByTestId("product-text-colors-title")).toHaveClass("text-emerald-600")
    expect(screen.getByTestId("price-badge-colors-title")).toHaveClass("text-emerald-600")
    expect(screen.getByTestId("color-reset-title")).toHaveClass("text-emerald-600")
    expect(screen.getByTestId("color-edit-mode-section")).toBeInTheDocument()
    expect(screen.getByTestId("flyer-palette-section")).toBeInTheDocument()
    expect(screen.getByTestId("product-text-colors-section")).toBeInTheDocument()
    expect(screen.getByTestId("price-badge-colors-section")).toBeInTheDocument()
    expect(screen.getByTestId("color-reset-section")).toBeInTheDocument()
    // Grid background, card background, footer + price/badge controls are all present.
    expect(screen.getByLabelText("Grid color swatch")).toBeInTheDocument()
    expect(screen.queryByLabelText("Product area background color swatch")).toBeNull()
    expect(screen.getByLabelText("Product card background color swatch")).toBeInTheDocument()
    expect(screen.getByText("Changes the full background of every product card.")).toBeInTheDocument()
    expect(screen.getByLabelText("Footer background color swatch")).toBeInTheDocument()
    const footerField = screen.getByLabelText("Footer background color swatch").closest("label")
    const gridField = screen.getByLabelText("Grid color swatch").closest("label")
    const cardField = screen.getByLabelText("Product card background color swatch").closest("label")
    expect(footerField && gridField && footerField.compareDocumentPosition(gridField) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(gridField && cardField && gridField.compareDocumentPosition(cardField) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByLabelText("Product card border/divider color swatch")).toBeNull()
    expect(screen.getByLabelText("Product name text color swatch")).toBeInTheDocument()
    expect(screen.getByLabelText("Product name background color swatch")).toBeInTheDocument()
    expect(screen.getByText("Changes only the background behind product names.")).toBeInTheDocument()
    expect(screen.getByLabelText("Price badge color swatch")).toBeInTheDocument()
    expect(screen.getByLabelText("Sale price text color swatch")).toBeInTheDocument()
    expect(screen.getByLabelText("Discount badge color swatch")).toBeInTheDocument()
    // The Card role gets its own palette chip.
    expect(screen.getByTestId("palette-chip-card")).toBeInTheDocument()
  })

  it("keeps the full flyer color system visible when a product is selected", () => {
    useEditorStore.getState().setProducts(sampleProducts.slice(0, 2))
    useEditorStore.getState().selectElement({ type: "product", productId: "prod-fresh-tomato" })

    render(<ColorEditor />)

    expect(screen.getByText("Flyer color system")).toBeInTheDocument()
    expect(screen.getByTestId("selected-product-colors")).toBeInTheDocument()
    expect(screen.getByTestId("flyer-palette-section")).toBeInTheDocument()
    expect(screen.getByTestId("product-text-colors-section")).toBeInTheDocument()
    expect(screen.getByTestId("price-badge-colors-section")).toBeInTheDocument()
  })

  it("keeps Colors active for direct canvas selection when color editor mode is enabled", () => {
    useEditorStore.getState().setActiveTool("colors")
    render(<ColorEditor />)

    const modeSwitch = screen.getByRole("switch", { name: "Color editor" })
    expect(modeSwitch).toHaveAttribute("aria-checked", "false")
    expect((useEditorStore.getState() as { isColorEditing?: boolean }).isColorEditing).toBe(false)

    fireEvent.click(modeSwitch)

    expect(modeSwitch).toHaveAttribute("aria-checked", "true")
    expect((useEditorStore.getState() as { isColorEditing?: boolean }).isColorEditing).toBe(true)

    useEditorStore.getState().selectElement({ type: "hero" })
    expect(useEditorStore.getState().activeTool).toBe("colors")

    useEditorStore.getState().selectElement({ type: "footer" })
    expect(useEditorStore.getState().activeTool).toBe("colors")

    useEditorStore.getState().selectElement({ type: "product", productId: "prod-fresh-tomato" })
    expect(useEditorStore.getState().activeTool).toBe("colors")
  })

  it("disables product name background editing when no basket is loaded", () => {
    const emptyZones = cloneZones()
    emptyZones.productGrid.productIds = []
    emptyZones.productGrid.productCount = 0
    useEditorStore.getState().init("color-editor-empty-basket-test", emptyZones)
    useEditorStore.getState().setProducts([])

    render(<ColorEditor />)

    expect(screen.getByText("Load a basket to preview product name background.")).toBeInTheDocument()
    expect(screen.getByLabelText("Product name background color swatch")).toBeDisabled()
    expect(screen.getByLabelText("Product name background color hex")).toBeDisabled()
  })

  it("resets product area background to the resolved palette background", () => {
    const tinted = cloneZones()
    tinted.style_json = {
      palette_custom: {
        gridBackground: "#452ACB",
      },
    }
    tinted.productGrid.productAreaBackground = "#ECFDF5"
    useEditorStore.getState().init("color-editor-reset-product-area-test", tinted)

    render(<ColorEditor />)
    fireEvent.click(screen.getByTestId("reset-product-area-background"))

    expect(useEditorStore.getState().zones?.productGrid.productAreaBackground).toBe("#452ACB")
    expect(useEditorStore.getState().zones?.productGrid.productAreaBackgroundOverride).toBe(false)
  })

  it("resets card backgrounds to white without touching other colors", () => {
    const tinted = cloneZones()
    tinted.productGrid.cardBackground = "#D1FAE5"
    tinted.productGrid.globalCardBackground = "#D1FAE5"
    tinted.productGrid.productNameBackground = "#FEF3C7"
    tinted.footer.backgroundColor = "#134E4A"
    useEditorStore.getState().init("color-editor-reset-card-test", tinted)

    render(<ColorEditor />)
    fireEvent.click(screen.getByTestId("reset-card-backgrounds-white"))

    const zones = useEditorStore.getState().zones
    expect(zones?.productGrid.globalCardBackground).toBe("#FFFFFF")
    expect(zones?.productGrid.cardBackground).toBe("#FFFFFF")
    expect(zones?.productGrid.productNameBackground).toBe("#FEF3C7")
    // Untouched: footer keeps its explicit color.
    expect(zones?.footer.backgroundColor).toBe("#134E4A")
  })

  it("resets product name backgrounds without touching card backgrounds", () => {
    const tinted = cloneZones()
    tinted.productGrid.cardBackground = "#D1FAE5"
    tinted.productGrid.globalCardBackground = "#D1FAE5"
    tinted.productGrid.productNameBackground = "#FEF3C7"
    useEditorStore.getState().init("color-editor-reset-name-background-test", tinted)
    useEditorStore.getState().setProducts(sampleProducts.slice(0, 2))

    render(<ColorEditor />)
    fireEvent.click(screen.getByTestId("reset-product-name-backgrounds"))

    const zones = useEditorStore.getState().zones
    expect(zones?.productGrid.productNameBackground).toBeUndefined()
    expect(zones?.productGrid.globalCardBackground).toBe("#D1FAE5")
    expect(zones?.productGrid.cardBackground).toBe("#D1FAE5")
  })

  it("updates the visible global card background when editing AI flyer product card color", () => {
    const aiZones = cloneZones()
    aiZones.templateSlug = "ai-lab-generated"
    aiZones.productGrid.cardBackground = "#FFF7ED"
    aiZones.productGrid.globalCardBackground = "#FFF7ED"
    useEditorStore.getState().init("color-editor-ai-test", aiZones)

    render(<ColorEditor />)

    commitSwatch("Product card background color", "#ECFDF5")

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

  it("shows a manual refresh action for the hero palette", () => {
    render(<ColorEditor />)

    expect(screen.getByRole("button", { name: "Refresh palette from hero" })).toBeInTheDocument()
  })

  it("previews fast swatch input without committing every drag tick", () => {
    const flushAnimationFrame = mockAnimationFrame()
    const storageSpy = vi.spyOn(Storage.prototype, "setItem")
    render(<ColorEditor />)

    const swatch = screen.getByLabelText("Price badge color swatch")
    fireEvent.pointerDown(swatch)
    fireEvent.input(swatch, { target: { value: "#111111" } })
    fireEvent.input(swatch, { target: { value: "#222222" } })
    fireEvent.input(swatch, { target: { value: "#333333" } })

    const zoneWritesBeforeRelease = storageSpy.mock.calls.filter(([key]) => key === "shelfsnap_flyer_zones_v1:color-editor-test")
    expect(zoneWritesBeforeRelease).toHaveLength(0)
    expect(useEditorStore.getState().zones?.pricing_settings?.price_badge_color).not.toBe("#333333")

    act(() => {
      flushAnimationFrame()
    })
    expect(useEditorStore.getState().zones?.pricing_settings?.price_badge_color).toBe("#333333")
    expect(useEditorStore.getState().zones?.productGrid.priceBadgeColor).toBe("#333333")

    fireEvent.pointerUp(swatch)

    const zoneWritesAfterRelease = storageSpy.mock.calls.filter(([key]) => key === "shelfsnap_flyer_zones_v1:color-editor-test")
    expect(zoneWritesAfterRelease).toHaveLength(1)
  })
})
