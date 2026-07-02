import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ProductGridZone } from "@/components/editor/canvas/ProductGridZone"
import { useEditorStore } from "@/lib/editor-store"
import { makeDefaultProductState } from "@/lib/flyer"
import { resolveFlyerSurfacePalette } from "@/lib/flyer/palette-resolver"
import { resolveGridGutter } from "@/lib/flyer/grid-spacing"
import { getQuickGridLayout } from "@/lib/grid-layouts"
import { applyProductImageOverride } from "@/lib/normalize-product-state"
import { sampleProducts } from "@/lib/sample-data"
import { sampleTemplates } from "@/lib/sample-templates"

function demoZonesWithFifteenProducts() {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
  zones.productGrid.columns = 5
  zones.productGrid.productCount = 15
  zones.productGrid.productIds = sampleProducts.slice(0, 15).map((product) => product.id)
  zones.productGrid.grid_layout = getQuickGridLayout("uniform-grid", 15)
  return zones
}

const productGridResizeHandleClasses = [
  "product-rnd-handle-top-left",
  "product-rnd-handle-top",
  "product-rnd-handle-top-right",
  "product-rnd-handle-right",
  "product-rnd-handle-bottom-right",
  "product-rnd-handle-bottom",
  "product-rnd-handle-bottom-left",
  "product-rnd-handle-left",
]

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
    document.body.classList.remove("flyer-previewing", "export-rendering")
    vi.unstubAllGlobals()
  })

  it("offers an Add-product slot in the trailing cell of a partial uniform row", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.grid_layout = undefined
    zones.productGrid.gridLayoutType = "uniform_4x3"
    zones.productGrid.columns = 4 // 15 products in 4 columns creates 16 cells, 1 spare
    useEditorStore.getState().init("uniform-4x3-add-slot-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    // The 16th cell (index 15) is a fillable Add-product slot, not a dead blank.
    expect(screen.getByTestId("add-product-slot-15")).toBeInTheDocument()
  })

  it("enriches catalog-backed product names before rendering Marathi flyers", () => {
    const catalogProduct = sampleProducts[0]
    const zones = demoZonesWithFifteenProducts()
    zones.language = "mr"
    zones.productGrid.productCount = 1
    zones.productGrid.productIds = ["basket-fresh-tomato"]
    useEditorStore.getState().init("marathi-product-enrichment-test", zones, [
      makeDefaultProductState("basket-fresh-tomato", 0),
    ])
    useEditorStore.getState().setProducts([{
      id: "basket-fresh-tomato",
      name: catalogProduct.name,
      sale_price: catalogProduct.sale_price,
      regular_price: catalogProduct.regular_price,
      unit: catalogProduct.unit,
      image_url: catalogProduct.image_url,
    }])

    render(<ProductGridZone />)

    expect(screen.getByTestId("product-name")).toHaveTextContent(catalogProduct.name_mr ?? catalogProduct.name)
  })

  it("tiles a 5-product mosaic with every product shown (no hidden slots)", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.grid_layout = undefined
    zones.productGrid.gridLayoutType = "mosaic_spice"
    zones.productGrid.productCount = 5
    zones.productGrid.productIds = sampleProducts.slice(0, 5).map((product) => product.id)
    useEditorStore.getState().init("mosaic-5-product-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    const mixed = screen.getByTestId("mixed-grid")
    expect(mixed).toHaveAttribute("data-layout-type", "mosaic_spice")
    // 5 product cards render; clean tiling leaves no empty cells Ã¢â€ â€™ no add-slots.
    expect(within(mixed).getByTestId("product-card-0")).toBeInTheDocument()
    expect(within(mixed).getByTestId("product-card-4")).toBeInTheDocument()
    expect(within(mixed).queryByTestId("add-product-slot-5")).toBeNull()
  })

  it("shows the grid-edit hint only while grid edit mode is enabled", () => {
    const { rerender } = render(<ProductGridZone />)
    expect(screen.queryByTestId("grid-edit-hint")).toBeNull()

    act(() => {
      useEditorStore.getState().setGridEditing(true)
    })
    rerender(<ProductGridZone />)
    expect(screen.getByTestId("grid-edit-hint")).toBeInTheDocument()
    expect(screen.getByTestId("grid-edit-hint")).toHaveTextContent(/drag to move/i)

    act(() => {
      useEditorStore.getState().setGridEditing(false)
    })
    rerender(<ProductGridZone />)
    expect(screen.queryByTestId("grid-edit-hint")).toBeNull()
  })

  it("renders selected product selection chrome above product content in grid edit mode", async () => {
    act(() => {
      useEditorStore.getState().setGridEditing(true)
      useEditorStore.getState().selectElement({ type: "product", productId: sampleProducts[0].id })
    })

    render(<ProductGridZone />)

    const chrome = await screen.findByTestId("product-selection-chrome-0")
    expect(chrome).toHaveClass("selection-chrome", "pointer-events-none", "z-[70]", "border-[#00AEEF]")
    expect(chrome).not.toHaveClass("bg-[#2D3340]/45")
    expect(screen.getByTestId("product-card-0")).not.toHaveClass("ring-[#ED1648]")
  })

  it("renders all eight selected product resize handles in grid edit mode", async () => {
    act(() => {
      useEditorStore.getState().setGridEditing(true)
      useEditorStore.getState().selectElement({ type: "product", productId: sampleProducts[0].id })
    })

    render(<ProductGridZone />)

    const selectedSlot = await screen.findByTestId("quick-layout-slot-0")
    for (const handleClass of productGridResizeHandleClasses) {
      const handle = selectedSlot.querySelector(`.${handleClass}`)
      expect(handle).not.toBeNull()
      expect(handle).toHaveClass("selection-chrome", "product-rnd-handle")
    }
  })

  it.each(["flyer-previewing", "export-rendering"])("hides selected product selection chrome in %s mode", (bodyClass) => {
    document.body.classList.add(bodyClass)
    act(() => {
      useEditorStore.getState().setGridEditing(true)
      useEditorStore.getState().selectElement({ type: "product", productId: sampleProducts[0].id })
    })

    render(<ProductGridZone />)

    expect(screen.queryByTestId("grid-edit-hint")).toBeNull()
    expect(screen.queryByTestId("product-selection-chrome-0")).toBeNull()
    expect(screen.queryByTestId("product-card-toolbar")).toBeNull()

    const selectedSlot = screen.getByTestId("quick-layout-slot-0")
    for (const handleClass of productGridResizeHandleClasses) {
      expect(selectedSlot.querySelector(`.${handleClass}`)).toBeNull()
    }
  })

  it("renders a 15-product normal flyer with the default Uniform Grid quick layout", () => {
    render(<ProductGridZone />)

    const gridLayout = useEditorStore.getState().zones?.productGrid.grid_layout
    const expectedLayout = getQuickGridLayout("uniform-grid", 15)

    expect(gridLayout?.layout_id).toBe("uniform-grid")
    expect(gridLayout?.cells).toHaveLength(15)

    const productSlots = screen.getAllByTestId(/^quick-layout-slot-/)
    expect(productSlots).toHaveLength(15)
    expectedLayout.cells.forEach((cell) => {
      expect(screen.getByTestId(`quick-layout-slot-${cell.slot_index}`)).toHaveStyle({
        left: `${cell.x * 100}%`,
        top: `${cell.y * 100}%`,
        width: `${cell.w * 100}%`,
        height: `${cell.h * 100}%`,
      })
    })
  }, 15000)

  it("uses compact product area padding so normal flyer grids stay dense", () => {
    render(<ProductGridZone />)

    expect(screen.getByTestId("zone-grid")).toHaveClass("p-3")
  })

  it("uses tighter default gutters for dense retail grids", () => {
    const zones = demoZonesWithFifteenProducts()
    useEditorStore.getState().init("dense-default-gutter-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    expect(resolveGridGutter("A4", zones.productGrid.cardSpacing)).toBe(3)
    expect(screen.getByTestId("quick-layout-slot-0").firstElementChild).toHaveStyle({
      paddingLeft: "1.5px",
      paddingRight: "1.5px",
    })
  })

  it("uses the template primary color for default product-grid gutters", () => {
    render(<ProductGridZone />)

    expect(screen.getByTestId("zone-grid")).toHaveStyle({
      background: "#821414",
      borderColor: "#FFB300",
      borderTopWidth: "0px",
      "--flyer-grid-bg": "#821414",
      "--flyer-grid-gutter": "#821414",
      "--flyer-grid-border": "#FFB300",
      "--flyer-accent": "#FFB300",
      "--flyer-price-badge-bg": "#ED1648",
    })
  })

  it("renders the Starter watermark inside the product grid only when requested", () => {
    render(<ProductGridZone showWatermark />)

    const watermark = screen.getByTestId("flyer-watermark")

    expect(watermark.closest('[data-testid="zone-grid"]')).toBe(screen.getByTestId("zone-grid"))
    expect(watermark).toHaveClass("pointer-events-none")
    expect(screen.getAllByText("CREATED WITH FLYER STUDIYO").length).toBeGreaterThanOrEqual(24)
  })

  it("keeps the product-grid watermark visible during export while add slots stay export-hidden", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.productCount = 2
    // Orphaned productId (no matching product in setProducts) → still renders
    // an add-product slot. Removed/hidden products are now filtered out of
    // the grid entirely so they no longer produce add-product slots.
    zones.productGrid.productIds = [sampleProducts[0].id, "orphaned-product-id"]
    useEditorStore.getState().init("export-watermark-add-slot-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)
    document.body.classList.add("export-rendering")

    render(<ProductGridZone showWatermark />)

    const watermark = screen.getByTestId("flyer-watermark")

    expect(watermark).toBeInTheDocument()
    expect(watermark).not.toHaveClass("editor-chrome")
    expect(watermark).not.toHaveClass("selection-chrome")
    expect(watermark).not.toHaveClass("add-product-slot")
    expect(screen.getByTestId("add-product-slot-1")).toHaveClass("add-product-slot")

    document.body.classList.remove("export-rendering")
  })

  it("keeps the hover edit veil from blocking product card hit testing", () => {
    render(<ProductGridZone />)

    fireEvent.mouseEnter(screen.getByTestId("product-card-0").parentElement!)

    expect(screen.getByTestId("product-edit-overlay-0")).toHaveClass("pointer-events-none")
    expect(screen.getByTestId("product-edit-overlay-button-0")).toHaveClass("pointer-events-auto")
  })

  it("shows only the blue product selection outline without a duplicate product-name pill", () => {
    render(<ProductGridZone />)

    fireEvent.click(screen.getByTestId("product-card-0"))

    expect(screen.getByTestId("selection-outline")).toBeInTheDocument()
    expect(screen.queryByText(/^Product:/)).not.toBeInTheDocument()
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
      price_block_position: { x: 0, y: 0 },
    }
    useEditorStore.getState().init("global-pricing-grid-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    const { queryByText } = render(<ProductGridZone />)

    expect(queryByText("MRP")).toBeNull()
    expect(queryByText("Save")).toBeNull()
  })

  it("uses product area background as the gutter and ignores manual divider overrides", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.productAreaBackground = "#ECFDF5"
    zones.productGrid.gridBorderColor = "#000000"
    zones.pricing_settings = {
      ...zones.pricing_settings!,
      show_price: true,
      show_mrp: true,
      show_offer_badge: true,
      price_badge_color: "#EA580C",
      price_text_color: "#111827",
      mrp_badge_color: "#F59E0B",
      offer_badge_color: "#166534",
      price_tag_style: "mrp_sale_save",
    }
    useEditorStore.getState().init("grid-color-render-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    const resolved = resolveFlyerSurfacePalette(zones)
    expect(screen.getByTestId("zone-grid")).toHaveStyle({
      background: "#ECFDF5",
      borderColor: resolved.gridBorder,
      "--flyer-grid-gutter": "#ECFDF5",
    })
    expect(resolved.gridBorder).not.toBe("#000000")
    expect(screen.getAllByTestId("price")[0].parentElement).toHaveStyle({ background: "#EA580C", color: "#111827" })
    expect(screen.getAllByText("MRP")[0].parentElement).toHaveStyle({ background: "#F59E0B" })
    expect(screen.getAllByTestId("offer-badge")[0]).toHaveStyle({ background: "#166534" })
  })

  it("keeps product area gutters independent from product card backgrounds", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.productAreaBackground = "#FFF8E1"
    zones.productGrid.productAreaBackgroundOverride = true
    zones.productGrid.productAreaBackgroundManualOverride = true
    zones.productGrid.cardBackground = "#FFFFFF"
    zones.productGrid.globalCardBackground = "#FFFFFF"
    zones.footer.backgroundColor = "#134E4A"
    useEditorStore.getState().init("grid-card-background-independence-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    expect(screen.getByTestId("zone-grid")).toHaveStyle({
      background: "#FFF8E1",
      "--flyer-grid-gutter": "#FFF8E1",
    })
    expect(screen.getByTestId("product-card-0")).toHaveStyle({ background: "#FFFFFF" })

    act(() => {
      useEditorStore.getState().updateZonesPreview((current) => ({
        ...current,
        productGrid: {
          ...current.productGrid,
          globalCardBackground: "#FFF7ED",
          cardBackground: "#FFF7ED",
        },
      }))
    })

    expect(screen.getByTestId("zone-grid")).toHaveStyle({
      background: "#FFF8E1",
      "--flyer-grid-gutter": "#FFF8E1",
    })
    expect(screen.getByTestId("product-card-0")).toHaveStyle({ background: "#FFF7ED" })
    expect(useEditorStore.getState().zones?.footer.backgroundColor).toBe("#134E4A")
  })

  it("lets an explicit per-product price badge color win over the resolved fallback", () => {
    const zones = demoZonesWithFifteenProducts()
    useEditorStore.getState().init("product-price-color-override-test", zones, [
      {
        ...makeDefaultProductState(sampleProducts[0].id, 0),
        use_global_pricing: false,
        per_product_colors: {
          price_bg: "#7C3AED",
        },
      },
    ])
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    expect(screen.getAllByTestId("price")[0].parentElement).toHaveStyle({ background: "#7C3AED" })
  })

  it("applies global badge type changes to all basket-loaded product cards", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.pricing_settings = {
      ...zones.pricing_settings,
      show_price: true,
      show_mrp: true,
      show_offer_badge: true,
      offer_badge_type: "custom",
      custom_offer_text: "",
    }
    useEditorStore.getState().init("global-badge-type-grid-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    const { rerender } = render(<ProductGridZone />)

    expect(screen.getAllByText("OFFER").length).toBeGreaterThanOrEqual(15)

    act(() => {
      useEditorStore.getState().updateZones((current) => ({
        ...current,
        pricing_settings: {
          ...current.pricing_settings!,
          offer_badge_type: "none",
          show_offer_badge: false,
        },
      }))
    })
    rerender(<ProductGridZone />)

    expect(screen.queryByText("OFFER")).not.toBeInTheDocument()
  })

  it("updates the rendered canvas image immediately from flyer product state", () => {
    const productId = sampleProducts[0].id
    render(<ProductGridZone />)

    const card = screen.getByTestId("product-card-0")
    expect(card.querySelector("img")).toHaveAttribute("src", sampleProducts[0].image_url)

    act(() => {
      useEditorStore.getState().updateProductState(productId, (state) => applyProductImageOverride(state, "flyer-specific-image"))
    })

    expect(screen.getByTestId("product-card-0").querySelector("img")).toHaveAttribute("src", "flyer-specific-image")
  })

  it("updates the rendered canvas image immediately when ProductSelectorModal inserts an inventory product", async () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.productCount = 1
    zones.productGrid.productIds = [""]
    useEditorStore.getState().init("product-selector-image-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    fireEvent.click(screen.getByTestId("add-product-slot-0"))
    const modal = await screen.findByTestId("product-selector-modal", {}, { timeout: 5000 })
    const addButtons = within(modal).getAllByRole("button", { name: "Add" })
    fireEvent.click(addButtons[0])

    expect(screen.getByTestId("product-card-0").querySelector("img")).toHaveAttribute("src", sampleProducts[0].image_url)
  })

  it("applies Card Background (All) to every normal grid product card", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.globalCardBackground = "#B03636"
    useEditorStore.getState().init("normal-card-background-all-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    for (let index = 0; index < 15; index += 1) {
      expect(screen.getByTestId(`product-card-${index}`)).toHaveStyle({ background: "#B03636" })
    }
  })

  it("applies Card Background (All) to every quick-layout product card", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.globalCardBackground = "#B03636"
    zones.productGrid.grid_layout = getQuickGridLayout("banner-breaker", 15)
    useEditorStore.getState().init("quick-layout-card-background-all-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    for (let index = 0; index < 15; index += 1) {
      expect(screen.getByTestId(`product-card-${index}`)).toHaveStyle({ background: "#B03636" })
    }
  })

  it("applies Card Background (All) to featured and spanned quick-layout cards", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.globalCardBackground = "#60A5FA"
    zones.productGrid.grid_layout = getQuickGridLayout("center-stage", 15)
    useEditorStore.getState().init("featured-card-background-all-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    expect(screen.getByTestId("quick-layout-slot-0")).toHaveStyle({
      width: "33.33333333333333%",
      height: "66.66666666666666%",
    })
    expect(screen.getByTestId("product-card-0")).toHaveStyle({ background: "#60A5FA" })
    expect(screen.getByTestId("product-card-14")).toHaveStyle({ background: "#60A5FA" })
  })

  it("applies product name background only to the name strip", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.globalCardBackground = "#F8FAFC"
    zones.productGrid.productNameBackground = "#FEF3C7"
    useEditorStore.getState().init("product-name-background-render-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    const card = screen.getByTestId("product-card-0")
    expect(card).toHaveStyle({ background: "#F8FAFC" })
    expect(within(card).getByTestId("product-name").parentElement).toHaveStyle({ background: "#FEF3C7" })
    expect(within(card).getByTestId("price").parentElement).not.toHaveStyle({ background: "#FEF3C7" })
  })

  it("changing product name background does not change the card surface", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.globalCardBackground = "#FFFFFF"
    zones.productGrid.productNameBackground = "#DBEAFE"
    useEditorStore.getState().init("product-name-background-isolated-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    expect(screen.getByTestId("product-card-0")).toHaveStyle({ background: "#FFFFFF" })
    expect(within(screen.getByTestId("product-card-0")).getByTestId("product-name").parentElement).toHaveStyle({
      background: "#DBEAFE",
    })
  })

  it("does not show product-name background blocks in empty slots", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.productCount = 2
    zones.productGrid.productIds = ["", ""]
    zones.productGrid.productNameBackground = "#FEF3C7"
    useEditorStore.getState().init("empty-product-name-background-test", zones)
    useEditorStore.getState().setProducts([])

    render(<ProductGridZone />)

    expect(screen.queryByTestId("product-name")).not.toBeInTheDocument()
    expect(screen.getByTestId("add-product-slot-0")).toHaveClass("bg-white/88")
    expect(screen.getByTestId("add-product-slot-1")).toHaveClass("bg-white/88")
  })

  it("lets an explicit product card background override beat Card Background (All)", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.globalCardBackground = "#B03636"
    zones.productGrid.grid_layout = getQuickGridLayout("mosaic", 15)
    useEditorStore.getState().init("product-card-background-override-test", zones, [
      {
        ...useEditorStore.getState().productStates[0],
        productId: sampleProducts[0].id,
        product_id: sampleProducts[0].id,
        positionIndex: 0,
        slot_index: 0,
        card_background_color: "#22C55E",
        card_background_color_override: true,
      },
    ])
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    expect(screen.getByTestId("product-card-0")).toHaveStyle({ background: "#22C55E" })
    expect(screen.getByTestId("product-card-1")).toHaveStyle({ background: "#B03636" })
  })

  it("uses the template card background when no product or flyer/global override exists", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.cardBackground = "#FDE68A"
    zones.productGrid.globalCardBackground = undefined
    useEditorStore.getState().init("template-card-background-test", zones, [
      {
        ...useEditorStore.getState().productStates[0],
        productId: sampleProducts[0].id,
        product_id: sampleProducts[0].id,
        positionIndex: 0,
        slot_index: 0,
        card_background_color: "#FFFFFF",
      },
    ])
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    expect(screen.getByTestId("product-card-0")).toHaveStyle({ background: "#FDE68A" })
    expect(screen.getByTestId("product-card-1")).toHaveStyle({ background: "#FDE68A" })
  })

  it("updates memoized ProductCard output when Card Background (All) changes", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.globalCardBackground = "#B03636"
    useEditorStore.getState().init("memoized-card-background-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    expect(screen.getByTestId("product-card-0")).toHaveStyle({ background: "#B03636" })

    act(() => {
      useEditorStore.getState().updateZonesPreview((current) => ({
        ...current,
        productGrid: {
          ...current.productGrid,
          globalCardBackground: "#60A5FA",
        },
      }))
    })

    expect(screen.getByTestId("product-card-0")).toHaveStyle({ background: "#60A5FA" })
    expect(screen.getByTestId("product-card-14")).toHaveStyle({ background: "#60A5FA" })
  })

  it("keeps export-rendering ProductGridZone cards on the same resolved background as preview", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.globalCardBackground = "#B03636"
    zones.productGrid.grid_layout = getQuickGridLayout("footer-feature", 15)
    useEditorStore.getState().init("export-card-background-all-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)
    document.body.classList.add("export-rendering")

    render(<ProductGridZone />)

    expect(screen.getByTestId("product-card-0")).toHaveStyle({ background: "#B03636" })
    expect(screen.getByTestId("product-card-14")).toHaveStyle({ background: "#B03636" })

    document.body.classList.remove("export-rendering")
  })

  it("uses the visible grid border color for product card outlines", () => {
    const zones = demoZonesWithFifteenProducts()
    useEditorStore.getState().init("visible-grid-border-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)
    const surfacePalette = {
      ...resolveFlyerSurfacePalette(zones),
      gridBorder: "#22C55E",
      cardBorder: "#99F6E4",
    }

    render(<ProductGridZone surfacePalette={surfacePalette} />)

    expect(screen.getByTestId("product-card-0")).toHaveStyle({ borderColor: "#22C55E" })
  })

  it("marking a product removed compacts the grid (no empty placeholder)", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.productCount = 2
    zones.productGrid.productIds = sampleProducts.slice(0, 2).map((product) => product.id)
    useEditorStore.getState().init("remove-product-slot-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    act(() => {
      useEditorStore.getState().updateProductState(sampleProducts[0].id, (state) => ({
        ...state,
        removed_from_flyer: true,
        slot_index: 0,
        positionIndex: 0,
      }))
    })

    // Removed products are filtered out of the slot list entirely so the
    // remaining product slides up. No empty `+` placeholder is rendered.
    expect(screen.queryByTestId("add-product-slot-0")).toBeNull()
    expect(screen.getByTestId("product-card-0")).toHaveAttribute("data-product-id", sampleProducts[1].id)
  })

  it("renders quick layout cells as absolute ProductGridZone-relative positions", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.grid_layout = getQuickGridLayout("hero-top-left", 15)
    useEditorStore.getState().init("quick-layout-render-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    const heroSlot = screen.getByTestId("quick-layout-slot-0")
    const normalSlot = screen.getByTestId("quick-layout-slot-1")

    expect(heroSlot).toHaveStyle({
      left: "0%",
      top: "0%",
      width: "33.33333333333333%",
      height: "66.66666666666666%",
    })
    expect(normalSlot).toHaveStyle({
      left: "33.33333333333333%",
      top: "0%",
    })
    expect(screen.getByTestId("product-card-0")).toHaveAttribute("data-product-id", sampleProducts[0].id)
  })

  it("applies product image position inside cards without moving cards, price, MRP, or offer badges", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.product_image_position = { x: 12, y: -8 }
    useEditorStore.getState().init("product-image-position-render-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    expect(screen.getByTestId("quick-layout-slot-0")).toHaveStyle({
      left: "0%",
      top: "0%",
    })

    const card = screen.getByTestId("product-card-0")
    const image = card.querySelector("img")
    expect(image?.style.objectPosition).toBe("center")
    expect(image?.style.transform ?? "").toBe("translate(12%, -8%) scale(1.25)")

    expect(within(card).getByTestId("price-block")).toHaveStyle({ left: "4px" })
    expect(within(card).getByText("MRP").parentElement).toHaveStyle({ background: "#F97316" })
    expect(within(card).getByTestId("offer-badge")).toHaveStyle({ right: "8px", top: "8px" })
  })

  it("uses the safe default product image position for old flyers without the config", () => {
    const zones = demoZonesWithFifteenProducts()
    delete zones.productGrid.product_image_position
    useEditorStore.getState().init("old-flyer-product-image-position-render-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    const image = screen.getByTestId("product-card-0").querySelector("img")
    expect(image?.style.objectPosition).toBe("center")
    expect(image?.style.transform ?? "").toBe("translate(0%, 0%) scale(1.25)")
  })

  it("does not render product position editor controls during export rendering", () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.product_image_position = { x: -10, y: 10 }
    useEditorStore.getState().init("export-product-image-position-render-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)
    document.body.classList.add("export-rendering")

    render(<ProductGridZone />)

    expect(screen.queryByRole("button", { name: "Product Position" })).toBeNull()
    expect(screen.queryByTestId("product-position-pad")).toBeNull()
    const image = screen.getByTestId("product-card-0").querySelector("img")
    expect(image?.style.objectPosition).toBe("center")
    expect(image?.style.transform ?? "").toBe("translate(-10%, 10%) scale(1.25)")

    document.body.classList.remove("export-rendering")
  })

  it("the remove toolbar action compacts the grid (removes the slot entirely)", async () => {
    const zones = demoZonesWithFifteenProducts()
    zones.productGrid.productCount = 2
    zones.productGrid.productIds = sampleProducts.slice(0, 2).map((product) => product.id)
    useEditorStore.getState().init("toolbar-remove-product-slot-test", zones)
    useEditorStore.getState().setProducts(sampleProducts)

    render(<ProductGridZone />)

    fireEvent.click(screen.getAllByRole("button", { name: "Remove from flyer" })[0])
    fireEvent.click(await screen.findByRole("button", { name: "Remove" }))

    // Removed product slides out; remaining product is now at slot 0. The grid
    // shrinks to 1 cell instead of leaving an empty `+` placeholder behind.
    expect(screen.queryByTestId("add-product-slot-0")).toBeNull()
    expect(useEditorStore.getState().zones?.productGrid.productIds).toEqual([sampleProducts[1].id])
    expect(useEditorStore.getState().zones?.productGrid.productCount).toBe(1)
    // The product itself stays in the available products list so the user can
    // re-add it via "Add Single Product" / "Choose from Baskets".
    expect(useEditorStore.getState().products.some((product) => product.id === sampleProducts[0].id)).toBe(true)
  })
})
