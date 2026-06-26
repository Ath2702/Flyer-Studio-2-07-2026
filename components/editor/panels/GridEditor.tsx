"use client"

import { useState } from "react"
import { LayoutGrid, SlidersHorizontal, Tag } from "lucide-react"

import { QuickGridLayouts } from "@/components/editor/grid/QuickGridLayouts"
import { LoadBasketControl } from "@/components/editor/panels/LoadBasketControl"
import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { PanelAccentLabel } from "@/components/editor/controls/PanelAccentLabel"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"
import { EditorControlSection, EditorSegmentedControl, EditorSliderControl, EditorToggleControl } from "@/components/editor/controls/EditorControls"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DEFAULT_PRICING_SETTINGS, legacyPriceBadgeStyle, normalizePricingSettings } from "@/lib/discount"
import { useEditorStore } from "@/lib/editor-store"
import { makeDefaultProductState } from "@/lib/flyer"
import { canPlaceLayout, cellToLayout, createGridMetrics, createUniformLayouts, normalizeLayout, type ProductGridLayoutMap } from "@/lib/grid-layout"
import { DEFAULT_QUICK_GRID_LAYOUT_ID, QUICK_GRID_LAYOUTS, getQuickGridLayout, isQuickGridLayoutId, type FlyerGridLayout, type QuickGridLayoutId } from "@/lib/grid-layouts"
import { layoutSlotCount, uniformColumns } from "@/lib/grid-presets"
import { DEFAULT_PRODUCT_IMAGE_SCALE } from "@/lib/product-controls"
import { sampleProducts } from "@/lib/sample-data"
import type { FlyerZones, OfferBadgeType, PaperSize, PriceTagStyle, PricingSettings, ProductGridLayoutType } from "@/lib/types"

type Columns = FlyerZones["productGrid"]["columns"]
type BadgeStyle = FlyerZones["productGrid"]["priceBadgeStyle"]
type VisibleBadgeStyle = Extract<BadgeStyle, "standard_retail" | "classic_price_badge">
type GlobalPriceContainerStyle = Extract<PriceTagStyle, "mrp_sale_save" | "modern_chevron">

const GRID_WIDTH = 746
const GRID_HEIGHT = 520
const GRID_COLUMNS = 5
const GRID_ROWS = 3

const PRICE_CONTAINER_STYLE_LABELS: Record<GlobalPriceContainerStyle, string> = {
  mrp_sale_save: "Default Stacked",
  modern_chevron: "Modern Chevron",
}

function priceContainerStyleValue(style: PriceTagStyle): GlobalPriceContainerStyle {
  return style === "modern_chevron" ? "modern_chevron" : "mrp_sale_save"
}

export function GridEditor() {
  const [lastGridLayout, setLastGridLayout] = useState<FlyerGridLayout | null | undefined>(undefined)
  const [canUndoQuickLayout, setCanUndoQuickLayout] = useState(false)
  const [resetGridConfirmOpen, setResetGridConfirmOpen] = useState(false)
  const zones = useEditorStore((state) => state.zones)
  const paperSize = useEditorStore((state) => state.paperSize)
  const products = useEditorStore((state) => state.products)
  const productStates = useEditorStore((state) => state.productStates)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const setPaperSize = useEditorStore((state) => state.setPaperSize)
  const setGridEditing = useEditorStore((state) => state.setGridEditing)
  const setProductStates = useEditorStore((state) => state.setProductStates)
  const updateZonesPreview = useEditorStore((state) => state.updateZonesPreview)
  const updateZones = useEditorStore((state) => state.updateZones)

  const pricingSettings = normalizePricingSettings(zones?.pricing_settings, zones?.productGrid)
  const badgeStyle: VisibleBadgeStyle = pricingSettings.price_tag_style === "classic_red" ? "classic_price_badge" : "standard_retail"
  const globalPriceContainerStyle = priceContainerStyleValue(pricingSettings.price_tag_style)

  const gridLayoutType: ProductGridLayoutType = zones?.productGrid.gridLayoutType ?? "uniform_5x3"
  const activeQuickLayout = zones?.productGrid.grid_layout?.layout_id
  const productSlotCount = zones?.productGrid.productIds.length || zones?.productGrid.productCount || 0
  const activeQuickLayoutLabel = QUICK_GRID_LAYOUTS.find((layout) => layout.id === activeQuickLayout)?.label ?? "Template Layout"

  function setGridLayout(type: ProductGridLayoutType) {
    const cols = uniformColumns(type)
    const slotCount = zones?.productGrid.productIds.length || zones?.productGrid.productCount || 0
    updateZones((oldZones) => ({
      ...oldZones,
      productGrid: {
        ...oldZones.productGrid,
        gridLayoutType: type,
        ...(cols ? { columns: cols } : {}),
        grid_layout: type === "uniform_5x3"
          ? getQuickGridLayout(DEFAULT_QUICK_GRID_LAYOUT_ID, slotCount)
          : undefined,
      },
    }))
  }

  function applyPricingPatch(oldZones: FlyerZones, patch: Partial<PricingSettings>): FlyerZones {
    const nextPricing = normalizePricingSettings({ ...(oldZones.pricing_settings ?? DEFAULT_PRICING_SETTINGS), ...patch }, oldZones.productGrid)
    return {
      ...oldZones,
      pricing_settings: nextPricing,
      productGrid: {
        ...oldZones.productGrid,
        showMRP: nextPricing.show_mrp,
        showDiscount: nextPricing.show_offer_badge,
        priceBadgeStyle: legacyPriceBadgeStyle(nextPricing.price_tag_style),
        priceBadgeColor: nextPricing.price_badge_color,
        discountBadgeBg: nextPricing.offer_badge_color,
        priceBadgeSize: nextPricing.price_badge_size,
      },
    }
  }

  function updatePricingSettings(patch: Partial<PricingSettings>) {
    updateZones((oldZones) => applyPricingPatch(oldZones, patch))
  }

  // Live preview (no undo history) for smooth colour-swatch dragging.
  function previewPricingSettings(patch: Partial<PricingSettings>) {
    updateZonesPreview((oldZones) => applyPricingPatch(oldZones, patch))
  }

  function applyQuickLayout(layoutId: QuickGridLayoutId) {
    const slotCount = zones?.productGrid.productIds.length || zones?.productGrid.productCount || 0
    const nextLayout = getQuickGridLayout(layoutId, slotCount)

    setLastGridLayout(zones?.productGrid.grid_layout)
    setCanUndoQuickLayout(true)
    updateZones((oldZones) => ({
      ...oldZones,
      productGrid: {
        ...oldZones.productGrid,
        grid_layout: nextLayout,
      },
    }))
  }

  function undoLastQuickLayout() {
    const slotCount = zones?.productGrid.productIds.length || zones?.productGrid.productCount || 0
    const fallbackLayout = getQuickGridLayout(DEFAULT_QUICK_GRID_LAYOUT_ID, slotCount)
    updateZones((oldZones) => ({
      ...oldZones,
      productGrid: {
        ...oldZones.productGrid,
        grid_layout: lastGridLayout ?? fallbackLayout,
      },
    }))
    setLastGridLayout(undefined)
    setCanUndoQuickLayout(false)
  }

  function currentResetLayoutId(): QuickGridLayoutId {
    const layout = zones?.productGrid.grid_layout
    if (isQuickGridLayoutId(layout?.base_layout_id)) return layout.base_layout_id
    if (isQuickGridLayoutId(layout?.layout_id)) return layout.layout_id
    return DEFAULT_QUICK_GRID_LAYOUT_ID
  }

  function resetGridOverrides() {
    const productIds = zones?.productGrid.productIds ?? []
    const layoutId = currentResetLayoutId()
    const slotCount = productIds.length || zones?.productGrid.productCount || 0

    setProductStates(productStates.map((state) =>
      productIds.includes(state.productId) ? { ...state, layout: null } : state
    ))
    updateZones((oldZones) => ({
      ...oldZones,
      productGrid: {
        ...oldZones.productGrid,
        grid_layout: getQuickGridLayout(layoutId, oldZones.productGrid.productIds.length || oldZones.productGrid.productCount || slotCount),
      },
    }))
    setResetGridConfirmOpen(false)
  }

  function getGridContext() {
    if (!zones) return null

    const explicitIds = zones.productGrid.productIds
    const fallbackProducts = products.length ? products : sampleProducts
    const fallbackCount = zones.productGrid.productCount || fallbackProducts.length
    const ids = explicitIds.length ? explicitIds : fallbackProducts.slice(0, fallbackCount).map((product) => product.id)
    const rows = Math.max(GRID_ROWS, Math.ceil(Math.max(ids.length, 1) / GRID_COLUMNS))
    const metrics = createGridMetrics({
      width: GRID_WIDTH,
      height: GRID_HEIGHT,
      columns: GRID_COLUMNS,
      rows,
      gap: zones.productGrid.cardSpacing,
    })
    const statesById = new Map(productStates.map((state) => [state.productId, state]))
    const layouts: ProductGridLayoutMap = Object.fromEntries(ids.map((id, index) => [
      id,
      normalizeLayout(statesById.get(id)?.layout, index, metrics),
    ]))

    return { ids, metrics, layouts, statesById }
  }

  function saveLayouts(ids: string[], layouts: ProductGridLayoutMap) {
    setProductStates([
      ...productStates.filter((state) => !ids.includes(state.productId)),
      ...ids.map((id, index) => {
        const existing = productStates.find((state) => state.productId === id) ?? makeDefaultProductState(id, index)
        return {
          ...existing,
          positionIndex: index,
          layout: layouts[id],
        }
      }),
    ])
  }

  function resetUniformGrid() {
    const context = getGridContext()
    if (!context) return

    saveLayouts(context.ids, createUniformLayouts(context.ids, context.metrics))
    updateZones((oldZones) => ({
      ...oldZones,
      productGrid: {
        ...oldZones.productGrid,
        columns: GRID_COLUMNS,
        productCount: context.ids.length,
        gridLayoutType: "uniform_5x3",
        grid_layout: getQuickGridLayout(DEFAULT_QUICK_GRID_LAYOUT_ID, context.ids.length),
      },
    }))
    setGridEditing(true)
  }

  function compactGrid() {
    const context = getGridContext()
    if (!context) return

    saveLayouts(context.ids, createUniformLayouts(context.ids, context.metrics))
    updateZones((oldZones) => ({
      ...oldZones,
      productGrid: {
        ...oldZones.productGrid,
        columns: GRID_COLUMNS,
        productCount: context.ids.length,
        cardSpacing: 4,
        gridLayoutType: "uniform_5x3",
        grid_layout: undefined,
      },
    }))
    setGridEditing(true)
  }

  function findAvailableLayout(context: NonNullable<ReturnType<typeof getGridContext>>, productId: string, colSpan: number, rowSpan: number) {
    const current = context.layouts[productId]
    const sameCell = cellToLayout(context.metrics, {
      col: Math.min(current.col, context.metrics.columns - colSpan),
      row: Math.min(current.row, context.metrics.rows - rowSpan),
      col_span: colSpan,
      row_span: rowSpan,
    })

    if (canPlaceLayout(context.layouts, productId, sameCell)) return sameCell

    for (let row = 0; row <= context.metrics.rows - rowSpan; row += 1) {
      for (let col = 0; col <= context.metrics.columns - colSpan; col += 1) {
        const candidate = cellToLayout(context.metrics, { col, row, col_span: colSpan, row_span: rowSpan })
        if (canPlaceLayout(context.layouts, productId, candidate)) return candidate
      }
    }

    return null
  }

  function makeSelectedLarger() {
    if (selectedElement.type !== "product") return
    const context = getGridContext()
    if (!context || !context.ids.includes(selectedElement.productId)) return

    const nextLayout = findAvailableLayout(context, selectedElement.productId, 2, 1) ?? findAvailableLayout(context, selectedElement.productId, 2, 2)
    if (!nextLayout) return

    saveLayouts(context.ids, {
      ...context.layouts,
      [selectedElement.productId]: nextLayout,
    })
    setGridEditing(true)
  }

  function makeSelectedNormal() {
    if (selectedElement.type !== "product") return
    const context = getGridContext()
    if (!context || !context.ids.includes(selectedElement.productId)) return

    const current = context.layouts[selectedElement.productId]
    const nextLayout = cellToLayout(context.metrics, {
      col: current.col,
      row: current.row,
      col_span: 1,
      row_span: 1,
    })

    saveLayouts(context.ids, {
      ...context.layouts,
      [selectedElement.productId]: nextLayout,
    })
    setGridEditing(true)
  }

  return (
    <div data-editor-panel="grid" data-testid="panel-grid" className="grid gap-4 p-4">
      <header>
        <PanelAccentLabel icon={LayoutGrid} testId="grid-panel-title">Grid</PanelAccentLabel>
        <h2 className="mt-1 text-lg font-bold">Product layout</h2>
      </header>
      <LoadBasketControl />
      <Card className="gap-4 rounded-lg p-4">
        <SegmentedToggle<PaperSize> label="Paper size" value={paperSize} options={[{ label: "A5", value: "A5" }, { label: "A4", value: "A4" }, { label: "A3", value: "A3" }, { label: "Social", value: "Social" }]} testIdPrefix="paper" onChange={setPaperSize} />
        <div className="grid gap-1.5">
          <SegmentedToggle<ProductGridLayoutType>
            label="Grid Style"
            value={gridLayoutType}
            options={[
              { label: "Uniform 5×3", value: "uniform_5x3" },
              { label: "Uniform 4×3", value: "uniform_4x3" },
              { label: "Mosaic", value: "mosaic_spice" },
              { label: "Hero Mixed", value: "hero_mixed" },
            ]}
            testIdPrefix="grid-style"
            onChange={setGridLayout}
          />
          {(() => {
            // Effective product count: explicit slot ids, else the template's productCount
            // (templates ship productIds: [] and fall back to that many sample products).
            const total = zones?.productGrid.productIds.length || zones?.productGrid.productCount || 0
            // Mosaic / Hero Mixed now tile to the actual count, so they show every
            // product (only an extreme count past the safety cap is ever hidden).
            const cap = layoutSlotCount(gridLayoutType, total)
            if (cap == null) return null
            const shown = total > 0 ? Math.min(cap, total) : cap
            const hidden = Math.max(0, total - cap)
            return (
              <p data-testid="grid-style-hint" className="text-xs text-muted-foreground">
                This layout arranges {shown} {shown === 1 ? "product" : "products"}.
                {hidden > 0 ? ` ${hidden} ${hidden === 1 ? "product is" : "products are"} hidden but saved.` : ""}
              </p>
            )
          })()}
        </div>
        <SegmentedToggle<Columns> label="Product grid columns" value={zones?.productGrid.columns ?? "auto"} options={[{ label: "2", value: 2 }, { label: "3", value: 3 }, { label: "4", value: 4 }, { label: "5", value: 5 }, { label: "Auto", value: "auto" }]} testIdPrefix="columns" onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, columns: value } }))} />
        <label className="grid gap-2 text-sm font-medium">
          Product count
          <input
            className="h-8 rounded-lg border bg-background px-2"
            type="number"
            min={1}
            max={30}
            value={zones?.productGrid.productCount ?? 0}
            onChange={(event) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, productCount: Number(event.target.value) } }))}
          />
        </label>
      </Card>
      <QuickGridLayouts activeLayoutId={activeQuickLayout} productCount={productSlotCount || 15} onApply={applyQuickLayout} />
      <div className="flex items-center justify-between gap-2 rounded-lg border border-[#00AEEF]/25 bg-[#00AEEF]/10 px-3 py-2 text-xs font-semibold text-[#2D3340]">
        <span data-testid="applied-quick-layout-label">Applied: {activeQuickLayoutLabel}</span>
        <div className="flex shrink-0 items-center gap-2">
          <Button type="button" variant="outline" size="sm" data-testid="reset-grid-button" className="h-7 px-2 text-xs" onClick={() => setResetGridConfirmOpen(true)}>
            Reset grid
          </Button>
          {canUndoQuickLayout ? (
            <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={undoLastQuickLayout}>
              Undo last layout
            </Button>
          ) : null}
        </div>
      </div>
      <EditorControlSection
        title={<PanelAccentLabel icon={Tag} testId="price-tag-settings-title">PRICE TAG SETTINGS</PanelAccentLabel>}
        description="Apply to all products. Individual products can still be customized later."
      >
        <div className="grid gap-3 rounded-lg border p-3">
          <div className="text-sm font-semibold">Price Container Style</div>
          <Label className="grid gap-1.5 text-sm font-medium">
            Global Style
            <Select
              value={globalPriceContainerStyle}
              onValueChange={(price_tag_style) => updatePricingSettings({ price_tag_style: price_tag_style as GlobalPriceContainerStyle })}
            >
              <SelectTrigger data-testid="global-price-container-style-trigger" className="w-full">
                <SelectValue>
                  {(value: unknown) => PRICE_CONTAINER_STYLE_LABELS[value as GlobalPriceContainerStyle] ?? "Default Stacked"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mrp_sale_save">Default Stacked</SelectItem>
                <SelectItem value="modern_chevron">Modern Chevron</SelectItem>
              </SelectContent>
            </Select>
          </Label>
        </div>
        <div className="grid gap-2 rounded-lg border p-3">
          <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Visible Tags</div>
          <EditorToggleControl label="Show Sale Price" checked={pricingSettings.show_price} onChange={(checked) => updatePricingSettings({ show_price: checked })} />
          <EditorToggleControl label="Show MRP" checked={pricingSettings.show_mrp} onChange={(checked) => updatePricingSettings({ show_mrp: checked })} />
          <EditorToggleControl label="Show Offer Badge" checked={pricingSettings.show_offer_badge} onChange={(checked) => updatePricingSettings({ show_offer_badge: checked })} />
        </div>
        <EditorSegmentedControl<OfferBadgeType>
          label="Offer Badge Type"
          value={pricingSettings.offer_badge_type}
          options={[
            { label: "SAVE \u20b9", value: "save" },
            { label: "% OFF", value: "percentage" },
            { label: "Buy 1 Get 1", value: "bogo" },
            { label: "None", value: "none" },
          ]}
          testIdPrefix="offer-badge-type"
          onChange={(offer_badge_type) => updatePricingSettings({ offer_badge_type, show_offer_badge: offer_badge_type !== "none" })}
        />
        {pricingSettings.offer_badge_type === "custom" ? (
          <label className="grid gap-1 text-sm font-medium">
            Custom badge text
            <input
              className="h-8 rounded-lg border bg-background px-2 text-sm"
              value={pricingSettings.custom_offer_text ?? ""}
              maxLength={24}
              placeholder="OFFER"
              onChange={(event) => updatePricingSettings({ custom_offer_text: event.target.value })}
            />
            <span className="text-[11px] font-normal text-muted-foreground">
              Shown on the offer badge. Example: BUY 1 GET 1
            </span>
          </label>
        ) : null}
        <p className="rounded-md border border-dashed border-border/70 bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
          Price position, plus price/MRP/offer badge <span className="font-semibold">colors</span>, live in the Products and Colors tabs.
        </p>
        <EditorSliderControl label="Price badge size" min={-20} max={40} value={pricingSettings.price_badge_size} suffix="%" testId="slider-price-badge-size" onPreview={(price_badge_size) => previewPricingSettings({ price_badge_size })} onChange={(price_badge_size) => updatePricingSettings({ price_badge_size })} />
        <EditorSliderControl label="MRP badge size" min={-20} max={40} value={pricingSettings.mrp_badge_size} suffix="%" testId="slider-mrp-badge-size" onPreview={(mrp_badge_size) => previewPricingSettings({ mrp_badge_size })} onChange={(mrp_badge_size) => updatePricingSettings({ mrp_badge_size })} />
        <EditorSliderControl label="Offer badge size" min={-20} max={40} value={pricingSettings.offer_badge_size} suffix="%" testId="slider-offer-badge-size" onPreview={(offer_badge_size) => previewPricingSettings({ offer_badge_size })} onChange={(offer_badge_size) => updatePricingSettings({ offer_badge_size })} />
      </EditorControlSection>
      <Card className="gap-4 rounded-lg p-4">
        <PanelAccentLabel icon={LayoutGrid} testId="card-layout-title">Card layout</PanelAccentLabel>
        <LabeledSlider label="Card spacing" min={4} max={32} value={zones?.productGrid.cardSpacing ?? 4} suffix="px" testId="slider-card-spacing" deferMs={100} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, cardSpacing: value } }))} />
        <LabeledSlider label="Card radius" min={0} max={16} value={zones?.productGrid.cardRadius ?? 8} suffix="px" testId="slider-card-radius" deferMs={100} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, cardRadius: value } }))} />
        <LabeledSlider label="Product card size" min={0.85} max={1.15} step={0.05} value={zones?.productGrid.cardHeightScale ?? 1} suffix="x" testId="slider-card-height-scale" deferMs={100} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, cardHeightScale: value } }))} />
        <LabeledSlider label="Product image scale" min={0.75} max={1.45} step={0.05} value={zones?.productGrid.imageScale ?? DEFAULT_PRODUCT_IMAGE_SCALE} testId="slider-product-image-scale" deferMs={100} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, imageScale: value } }))} />
        <SegmentedToggle<VisibleBadgeStyle> label="Legacy price style" value={badgeStyle} options={[{ label: "Retail", value: "standard_retail" }, { label: "Classic", value: "classic_price_badge" }]} testIdPrefix="price-badge" onChange={(value) => {
          if (globalPriceContainerStyle === "modern_chevron") return
          updatePricingSettings({ price_tag_style: value === "classic_price_badge" ? "classic_red" : "mrp_sale_save" })
        }} />
        <Toggle label="Show product name" checked={Boolean(zones?.productGrid.showProductName)} onChange={(checked) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, showProductName: checked } }))} />
      </Card>
      <Card className="gap-3 rounded-lg p-4">
        <PanelAccentLabel icon={SlidersHorizontal} testId="quick-controls-title">Quick controls</PanelAccentLabel>
        <div className="grid grid-cols-2 items-stretch gap-2">
          <Button type="button" variant="outline" className="h-auto min-h-9 w-full min-w-0 whitespace-normal px-2 py-1.5 text-center text-xs leading-tight" onClick={resetUniformGrid}>Reset to Uniform 5x3 Grid</Button>
          <Button type="button" variant="outline" className="h-auto min-h-9 w-full min-w-0 whitespace-normal px-2 py-1.5 text-center text-xs leading-tight" onClick={compactGrid}>Compact Grid</Button>
          <Button type="button" variant="outline" className="h-auto min-h-9 w-full min-w-0 whitespace-normal px-2 py-1.5 text-center text-xs leading-tight" onClick={makeSelectedLarger} disabled={selectedElement.type !== "product"}>Make Selected Larger</Button>
          <Button type="button" variant="outline" className="col-span-2 h-auto min-h-9 w-full min-w-0 whitespace-normal px-2 py-1.5 text-center text-xs leading-tight" onClick={makeSelectedNormal} disabled={selectedElement.type !== "product"}>Make Selected Normal</Button>
        </div>
      </Card>
      {resetGridConfirmOpen ? (
        <div className="fixed inset-0 z-[220] grid place-items-center bg-black/70 p-4" role="presentation">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="reset-grid-title"
            aria-describedby="reset-grid-description"
            className="w-full max-w-[420px] rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl"
          >
            <div className="grid gap-3 p-5">
              <h3 id="reset-grid-title" className="text-lg font-bold">
                Reset product grid?
              </h3>
              <p id="reset-grid-description" className="text-sm leading-6 text-muted-foreground">
                This will reset product card positions and sizes for the current grid layout. Products, colors, prices, and image settings will stay the same.
              </p>
            </div>
            <div className="flex flex-col-reverse gap-2 border-t bg-muted/35 p-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" className="h-9" onClick={() => setResetGridConfirmOpen(false)}>
                Cancel
              </Button>
              <Button type="button" variant="default" className="h-9" onClick={resetGridOverrides}>
                Reset grid
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
