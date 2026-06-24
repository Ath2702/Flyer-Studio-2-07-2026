"use client"

import { useEffect, useRef, useState } from "react"

import { QuickGridLayouts } from "@/components/editor/grid/QuickGridLayouts"
import { LoadBasketControl } from "@/components/editor/panels/LoadBasketControl"
import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { PricePositionControl } from "@/components/editor/controls/PricePositionControl"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"
import { ColorField } from "@/components/editor/controls/ColorField"
import { EditorControlSection, EditorSegmentedControl, EditorSliderControl, EditorToggleControl } from "@/components/editor/controls/EditorControls"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DEFAULT_PRICING_SETTINGS, legacyPriceBadgeStyle, normalizePricingSettings } from "@/lib/discount"
import { useEditorStore } from "@/lib/editor-store"
import { makeDefaultProductState } from "@/lib/flyer"
import { canPlaceLayout, cellToLayout, createGridMetrics, createUniformLayouts, normalizeLayout, type ProductGridLayoutMap } from "@/lib/grid-layout"
import { DEFAULT_QUICK_GRID_LAYOUT_ID, QUICK_GRID_LAYOUTS, getQuickGridLayout, type FlyerGridLayout, type QuickGridLayoutId } from "@/lib/grid-layouts"
import { layoutSlotCount, uniformColumns } from "@/lib/grid-presets"
import type { FlyerZones, OfferBadgeType, PaperSize, PriceTagStyle, PricingSettings, ProductGridLayoutType } from "@/lib/types"

type Columns = FlyerZones["productGrid"]["columns"]
type BadgeStyle = FlyerZones["productGrid"]["priceBadgeStyle"]
type VisibleBadgeStyle = Extract<BadgeStyle, "standard_retail" | "classic_price_badge">

const GRID_WIDTH = 746
const GRID_HEIGHT = 520
const GRID_COLUMNS = 5
const GRID_ROWS = 3
const CARD_BACKGROUND_COMMIT_DEBOUNCE_MS = 100

function normalizeHexColor(value: string) {
  const trimmed = value.trim()
  const match = trimmed.match(/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/)
  if (!match) return null

  const hex = match[1]
  const expanded = hex.length === 3
    ? hex.split("").map((char) => `${char}${char}`).join("")
    : hex
  return `#${expanded.toLowerCase()}`
}

function isPartialHexColor(value: string) {
  return /^#?[0-9a-fA-F]{0,6}$/.test(value.trim())
}

type SmoothCardBackgroundFieldProps = {
  value: string
  baselineZones: FlyerZones | null
  onPreview: (value: string) => void
  onCommit: (value: string, undoFrom?: FlyerZones | null) => void
}

function SmoothCardBackgroundField({ value, baselineZones, onPreview, onCommit }: SmoothCardBackgroundFieldProps) {
  const normalizedValue = normalizeHexColor(value) ?? "#ffffff"
  const [draftColor, setDraftColor] = useState(normalizedValue)
  const baselineRef = useRef<FlyerZones | null>(null)
  const lastCommittedRef = useRef(normalizedValue)
  const latestPreviewRef = useRef(normalizedValue)
  const frameRef = useRef<number | null>(null)
  const debounceRef = useRef<number | null>(null)
  const interactingRef = useRef(false)

  useEffect(() => {
    if (interactingRef.current) return
    const nextValue = normalizeHexColor(value) ?? "#ffffff"
    lastCommittedRef.current = nextValue
    latestPreviewRef.current = nextValue
    setDraftColor(nextValue)
  }, [value])

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current)
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current)
    }
  }, [])

  function ensureBaseline() {
    if (!baselineRef.current) baselineRef.current = baselineZones
  }

  function clearDebouncedCommit() {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current)
      debounceRef.current = null
    }
  }

  function schedulePreview(color: string) {
    latestPreviewRef.current = color
    if (frameRef.current !== null) return

    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = null
      onPreview(latestPreviewRef.current)
    })
  }

  function commitColor(color: string) {
    const normalized = normalizeHexColor(color)
    if (!normalized) {
      setDraftColor(lastCommittedRef.current)
      return
    }

    clearDebouncedCommit()
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
    onPreview(normalized)
    if (lastCommittedRef.current !== normalized) {
      onCommit(normalized, baselineRef.current)
      lastCommittedRef.current = normalized
    }
    latestPreviewRef.current = normalized
    baselineRef.current = null
    interactingRef.current = false
    setDraftColor(normalized)
  }

  function scheduleDebouncedCommit(color: string) {
    clearDebouncedCommit()
    debounceRef.current = window.setTimeout(() => commitColor(color), CARD_BACKGROUND_COMMIT_DEBOUNCE_MS)
  }

  function updateDraftColor(color: string) {
    const normalized = normalizeHexColor(color)
    if (!normalized) return

    ensureBaseline()
    setDraftColor(normalized)
    schedulePreview(normalized)
    scheduleDebouncedCommit(normalized)
  }

  function handleTextChange(value: string) {
    const normalized = normalizeHexColor(value)
    if (normalized) {
      updateDraftColor(normalized)
      return
    }

    if (isPartialHexColor(value)) {
      const trimmed = value.trim()
      setDraftColor(trimmed.startsWith("#") ? trimmed : `#${trimmed}`)
    }
  }

  const pickerValue = normalizeHexColor(draftColor) ?? lastCommittedRef.current

  return (
    <label className="grid gap-2 text-sm font-medium">
      <span>Card background color</span>
      <span className="grid grid-cols-[36px_minmax(0,1fr)] gap-2">
        <input
          aria-label="Card background color swatch"
          className="h-8 w-9 cursor-pointer rounded-lg border bg-transparent p-1"
          type="color"
          value={pickerValue}
          onPointerDown={() => {
            interactingRef.current = true
            ensureBaseline()
          }}
          onPointerUp={() => commitColor(latestPreviewRef.current)}
          onPointerCancel={() => commitColor(latestPreviewRef.current)}
          onChange={(event) => updateDraftColor(event.target.value)}
          onBlur={() => commitColor(latestPreviewRef.current)}
        />
        <Input
          aria-label="Card background color hex"
          value={draftColor}
          maxLength={7}
          className="font-mono text-xs uppercase"
          onChange={(event) => handleTextChange(event.target.value)}
          onBlur={() => commitColor(draftColor)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur()
              commitColor(draftColor)
            }
          }}
        />
      </span>
    </label>
  )
}

export function GridEditor() {
  const [lastGridLayout, setLastGridLayout] = useState<FlyerGridLayout | null | undefined>(undefined)
  const [canUndoQuickLayout, setCanUndoQuickLayout] = useState(false)
  const zones = useEditorStore((state) => state.zones)
  const paperSize = useEditorStore((state) => state.paperSize)
  const isGridEditing = useEditorStore((state) => state.isGridEditing)
  const productStates = useEditorStore((state) => state.productStates)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const setPaperSize = useEditorStore((state) => state.setPaperSize)
  const setGridEditing = useEditorStore((state) => state.setGridEditing)
  const setProductStates = useEditorStore((state) => state.setProductStates)
  const updateZonesPreview = useEditorStore((state) => state.updateZonesPreview)
  const updateZones = useEditorStore((state) => state.updateZones)

  const pricingSettings = normalizePricingSettings(zones?.pricing_settings, zones?.productGrid)
  const badgeStyle: VisibleBadgeStyle = pricingSettings.price_tag_style === "classic_red" ? "classic_price_badge" : "standard_retail"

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

  function updatePricingSettings(patch: Partial<PricingSettings>) {
    updateZones((oldZones) => {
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
    })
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

  function getGridContext() {
    if (!zones) return null

    const ids = zones.productGrid.productIds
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
    <div data-editor-panel="grid" data-testid="panel-grid" className="grid gap-6 p-5">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Grid</div>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-zinc-900 dark:text-white">Product layout</h2>
      </header>
      <LoadBasketControl />
      <div className="grid gap-5 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
        <SegmentedToggle<PaperSize> label="Paper size" value={paperSize} options={[{ label: "A5", value: "A5" }, { label: "A4", value: "A4" }, { label: "A3", value: "A3" }, { label: "Social", value: "Social" }]} testIdPrefix="paper" onChange={setPaperSize} />
        <Toggle label="Enable Grid Edit Mode" checked={isGridEditing} onChange={setGridEditing} />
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
            const cap = layoutSlotCount(gridLayoutType)
            if (cap == null) return null
            // Effective product count: explicit slot ids, else the template's productCount
            // (templates ship productIds: [] and fall back to that many sample products).
            const total = zones?.productGrid.productIds.length || zones?.productGrid.productCount || 0
            const shown = total > 0 ? Math.min(cap, total) : cap
            const hidden = Math.max(0, total - cap)
            return (
              <p data-testid="grid-style-hint" className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                This layout shows {shown} products.
                {hidden > 0 ? ` ${hidden} ${hidden === 1 ? "product is" : "products are"} hidden but saved.` : ""}
              </p>
            )
          })()}
        </div>
        <SegmentedToggle<Columns>
          label="Product grid columns"
          value={zones?.productGrid.columns ?? "auto"}
          options={[{ label: "2", value: 2 }, { label: "3", value: 3 }, { label: "4", value: 4 }, { label: "5", value: 5 }, { label: "Auto", value: "auto" }]}
          testIdPrefix="columns"
          onChange={(value) => {
            updateZones((oldZones) => ({
              ...oldZones,
              productGrid: {
                ...oldZones.productGrid,
                columns: value,
                grid_layout: undefined,
                gridLayoutType: oldZones.productGrid.gridLayoutType?.startsWith("uniform")
                  ? oldZones.productGrid.gridLayoutType
                  : "uniform_5x3",
              }
            }))
            // Clear custom layouts so the CSS grid takes over and flows them into the new column count
            setProductStates(productStates.map((state) => ({ ...state, layout: undefined })))
          }}
        />
        <label className="grid gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
          Product count
          <input
            className="h-9 rounded-lg border border-zinc-300 bg-white px-3 text-zinc-900 shadow-sm focus-visible:border-zinc-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 dark:border-white/10 dark:bg-black/20 dark:text-white dark:shadow-inner dark:focus-visible:border-white/20 dark:focus-visible:ring-white/20"
            type="number"
            min={1}
            max={30}
            value={zones?.productGrid.productCount ?? 0}
            onChange={(event) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, productCount: Number(event.target.value) } }))}
          />
        </label>
      </div>
      <QuickGridLayouts activeLayoutId={activeQuickLayout} productCount={productSlotCount || 15} onApply={applyQuickLayout} />
      <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-500/20 bg-sky-500/10 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-sky-400 shadow-inner">
        <span data-testid="applied-quick-layout-label">Applied: {activeQuickLayoutLabel}</span>
          {canUndoQuickLayout ? (
            <Button type="button" variant="ghost" size="sm" className="h-7 rounded-md bg-sky-500/10 px-2.5 text-[10px] text-sky-600 hover:bg-sky-500/20 hover:text-sky-700 dark:bg-white/[0.05] dark:text-sky-300 dark:hover:bg-white/10 dark:hover:text-white" onClick={undoLastQuickLayout}>
              Undo last layout
            </Button>
          ) : null}
      </div>
      <EditorControlSection title="PRICE TAG SETTINGS" description="Apply to all products. Individual products can still be customized later.">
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
            { label: "Custom", value: "custom" },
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
        <EditorSegmentedControl<PriceTagStyle>
          label="Price Style"
          value={pricingSettings.price_tag_style}
          options={[
            { label: "Clean", value: "clean" },
            { label: "Retail", value: "mrp_sale_save" },
            { label: "Classic", value: "classic_red" },
            { label: "Minimal", value: "minimal" },
          ]}
          testIdPrefix="price-tag-style"
          onChange={(price_tag_style) => updatePricingSettings({ price_tag_style })}
        />
        <PricePositionControl
          value={pricingSettings.price_block_position}
          onChange={(price_block_position) => updatePricingSettings({ price_block_position })}
        />
        <div className="grid gap-3">
          <ColorField label="Sale price color" value={pricingSettings.price_badge_color} onChange={(price_badge_color) => updatePricingSettings({ price_badge_color })} />
          <ColorField label="MRP color" value={pricingSettings.mrp_badge_color} onChange={(mrp_badge_color) => updatePricingSettings({ mrp_badge_color })} />
          <ColorField label="Offer badge color" value={pricingSettings.offer_badge_color} onChange={(offer_badge_color) => updatePricingSettings({ offer_badge_color })} />
        </div>
        <EditorSliderControl label="Price badge size" min={-20} max={40} value={pricingSettings.price_badge_size} suffix="%" testId="slider-price-badge-size" onChange={(price_badge_size) => updatePricingSettings({ price_badge_size })} />
        <EditorSliderControl label="MRP badge size" min={-20} max={40} value={pricingSettings.mrp_badge_size} suffix="%" testId="slider-mrp-badge-size" onChange={(mrp_badge_size) => updatePricingSettings({ mrp_badge_size })} />
        <EditorSliderControl label="Offer badge size" min={-20} max={40} value={pricingSettings.offer_badge_size} suffix="%" testId="slider-offer-badge-size" onChange={(offer_badge_size) => updatePricingSettings({ offer_badge_size })} />
      </EditorControlSection>
      <div className="grid gap-5 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
        <div className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-inner dark:border-white/[0.05] dark:bg-black/20">
          <div className="text-[13px] font-bold text-zinc-900 dark:text-white">Card Background (All)</div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Changes background color of every product card</p>
          <SmoothCardBackgroundField
            value={zones?.productGrid.globalCardBackground ?? "#FFFFFF"}
            baselineZones={zones}
            onPreview={(value) => updateZonesPreview((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, globalCardBackground: value } }))}
            onCommit={(value, undoFrom) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, globalCardBackground: value } }), { undoFrom })}
          />
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="mt-1 rounded-lg border border-slate-200/60 bg-white font-medium text-slate-600 transition-all hover:bg-slate-50 hover:text-slate-900 shadow-sm hover:shadow-md dark:border-0 dark:bg-white/[0.02] dark:text-zinc-300 dark:hover:bg-white/[0.05] dark:hover:text-white"
            onClick={() => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, globalCardBackground: "#FFFFFF" } }))}
          >
            Reset to white
          </Button>
        </div>
        <LabeledSlider label="Card spacing" min={4} max={32} value={zones?.productGrid.cardSpacing ?? 14} suffix="px" testId="slider-card-spacing" deferMs={100} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, cardSpacing: value } }))} />
        <LabeledSlider label="Card radius" min={0} max={16} value={zones?.productGrid.cardRadius ?? 8} suffix="px" testId="slider-card-radius" deferMs={100} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, cardRadius: value } }))} />
        <LabeledSlider label="Product card size" min={0.85} max={1.15} step={0.05} value={zones?.productGrid.cardHeightScale ?? 1} suffix="x" testId="slider-card-height-scale" deferMs={100} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, cardHeightScale: value } }))} />
        <LabeledSlider label="Product image scale" min={0.75} max={1.45} step={0.05} value={zones?.productGrid.imageScale ?? 1} testId="slider-product-image-scale" deferMs={100} onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, imageScale: value } }))} />
        <SegmentedToggle<VisibleBadgeStyle> label="Legacy price style" value={badgeStyle} options={[{ label: "Retail", value: "standard_retail" }, { label: "Classic", value: "classic_price_badge" }]} testIdPrefix="price-badge" onChange={(value) => updatePricingSettings({ price_tag_style: value === "classic_price_badge" ? "classic_red" : "mrp_sale_save" })} />
        <Toggle label="Show product name" checked={Boolean(zones?.productGrid.showProductName)} onChange={(checked) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, showProductName: checked } }))} />
      </div>
      <div className="grid gap-4 rounded-xl bg-gradient-to-b from-white to-slate-50/80 p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 dark:from-white/[0.02] dark:to-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05]">
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Quick controls</div>
        <div className="grid grid-cols-2 items-stretch gap-3">
          <Button type="button" variant="ghost" className="h-auto min-h-10 w-full min-w-0 whitespace-normal rounded-lg border border-zinc-200/60 bg-white px-3 py-2 text-center text-xs font-medium leading-tight text-zinc-600 transition-all hover:bg-zinc-100 hover:text-zinc-900 dark:border-0 dark:bg-white/[0.02] dark:text-zinc-300 dark:hover:bg-white/[0.05] dark:hover:text-white" onClick={() => setGridEditing(!isGridEditing)}>
            {isGridEditing ? "Finish Grid Edit Mode" : "Enable Grid Edit Mode"}
          </Button>
          <Button type="button" variant="ghost" className="h-auto min-h-10 w-full min-w-0 whitespace-normal rounded-lg border border-zinc-200/60 bg-white px-3 py-2 text-center text-xs font-medium leading-tight text-zinc-600 transition-all hover:bg-zinc-100 hover:text-zinc-900 dark:border-0 dark:bg-white/[0.02] dark:text-zinc-300 dark:hover:bg-white/[0.05] dark:hover:text-white" onClick={resetUniformGrid}>Reset to Uniform 5x3</Button>
          <Button type="button" variant="ghost" className="h-auto min-h-10 w-full min-w-0 whitespace-normal rounded-lg border border-zinc-200/60 bg-white px-3 py-2 text-center text-xs font-medium leading-tight text-zinc-600 transition-all hover:bg-zinc-100 hover:text-zinc-900 dark:border-0 dark:bg-white/[0.02] dark:text-zinc-300 dark:hover:bg-white/[0.05] dark:hover:text-white" onClick={compactGrid}>Compact Grid</Button>
          <Button type="button" variant="ghost" className="h-auto min-h-10 w-full min-w-0 whitespace-normal rounded-lg border border-zinc-200/60 bg-white px-3 py-2 text-center text-xs font-medium leading-tight text-zinc-600 transition-all hover:bg-zinc-100 hover:text-zinc-900 dark:border-0 dark:bg-white/[0.02] dark:text-zinc-300 dark:hover:bg-white/[0.05] dark:hover:text-white" onClick={makeSelectedLarger} disabled={selectedElement.type !== "product"}>Make Selected Larger</Button>
          <Button type="button" variant="ghost" className="col-span-2 h-auto min-h-10 w-full min-w-0 whitespace-normal rounded-lg border border-zinc-200/60 bg-white px-3 py-2 text-center text-xs font-medium leading-tight text-zinc-600 transition-all hover:bg-zinc-100 hover:text-zinc-900 dark:border-0 dark:bg-white/[0.02] dark:text-zinc-300 dark:hover:bg-white/[0.05] dark:hover:text-white" onClick={makeSelectedNormal} disabled={selectedElement.type !== "product"}>Make Selected Normal</Button>
        </div>
      </div>
    </div>
  )
}
