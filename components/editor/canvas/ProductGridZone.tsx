"use client"

import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import { Pencil } from "lucide-react"
import dynamic from "next/dynamic"

import { FlyerWatermark } from "@/components/editor/canvas/FlyerWatermark"
import { ProductCard } from "@/components/editor/canvas/ProductCard"
import { SelectionOutline } from "@/components/editor/canvas/SelectionOutline"
import { AddProductSlot } from "@/components/editor/product/AddProductSlot"
import { ProductCardToolbar } from "@/components/editor/product/ProductCardToolbar"
import { useEditorStore } from "@/lib/editor-store"
import { getProductPriceValues, resolveProductPricingSettings } from "@/lib/discount"
import { makeDefaultProductState } from "@/lib/flyer"
import { visibleSlotProductIds } from "@/lib/flyer/grid-slots"
import { resolveFlyerSurfacePalette, type FlyerSurfacePalette } from "@/lib/flyer/palette-resolver"
import { resolveGridGutter, resolveGridOuterPadding } from "@/lib/flyer/grid-spacing"
import { resolveProductCardBackground } from "@/lib/product-card-background"
import { resolveProductCardRadius } from "@/lib/product-card-radius"
import { combineProductImagePosition } from "@/lib/product-image-position"
import {
  canPlaceLayout,
  fitCellWithoutOverlap,
  cellToLayout,
  createGridMetrics,
  findLayoutAtPoint,
  findOverlappingLayout,
  layoutToCell,
  normalizeLayout,
  type ProductGridLayout,
  type ProductGridLayoutMap,
} from "@/lib/grid-layout"
import { getCardSizeKind, normalizeQuickLayoutToGridZone, validateGridLayout, type GridLayoutCell } from "@/lib/grid-layouts"
import { getMixedPreset, slotSize, type MixedGridPreset } from "@/lib/grid-presets"
import { localizeUnit, pickLang, useLang } from "@/lib/i18n"
import {
  DEFAULT_PRODUCT_CARD_BACKGROUND,
  DEFAULT_PRODUCT_IMAGE_SCALE,
  insertProductIntoSlot,
  markProductRemoved,
  normalizeProductControls,
  swapProductSlots,
} from "@/lib/product-controls"
import { enrichProductLocale, getProductLocaleCatalog } from "@/lib/product-locale-enrichment"
import { mergeProductWithState } from "@/lib/resolve-product-image"
import { sampleProducts } from "@/lib/sample-data"
import type { Product, ProductCardSize, ProductState } from "@/lib/types"

const DEFAULT_GRID_WIDTH = 746
const DEFAULT_GRID_HEIGHT = 520
const DEFAULT_COLUMNS = 5

const EditProductModal = dynamic(() => import("@/components/editor/product/EditProductModal").then((mod) => mod.EditProductModal), { ssr: false })
const ProductSelectorModal = dynamic(() => import("@/components/editor/product/ProductSelectorModal").then((mod) => mod.ProductSelectorModal), { ssr: false })
const Rnd = dynamic(() => import("react-rnd").then((mod) => mod.Rnd), { ssr: false })

const SELECTED_PRODUCT_RESIZE_HANDLES = {
  top: true,
  right: true,
  bottom: true,
  left: true,
  topRight: true,
  bottomRight: true,
  bottomLeft: true,
  topLeft: true,
}

const SELECTED_PRODUCT_RESIZE_HANDLE_CLASSES = {
  topLeft: "selection-chrome product-rnd-handle product-rnd-handle-corner product-rnd-handle-top-left",
  top: "selection-chrome product-rnd-handle product-rnd-handle-edge product-rnd-handle-top",
  topRight: "selection-chrome product-rnd-handle product-rnd-handle-corner product-rnd-handle-top-right",
  right: "selection-chrome product-rnd-handle product-rnd-handle-edge product-rnd-handle-right",
  bottomRight: "selection-chrome product-rnd-handle product-rnd-handle-corner product-rnd-handle-bottom-right",
  bottom: "selection-chrome product-rnd-handle product-rnd-handle-edge product-rnd-handle-bottom",
  bottomLeft: "selection-chrome product-rnd-handle product-rnd-handle-corner product-rnd-handle-bottom-left",
  left: "selection-chrome product-rnd-handle product-rnd-handle-edge product-rnd-handle-left",
}

function isEditorChromeSuppressed() {
  if (typeof document === "undefined") return false
  return document.body.classList.contains("flyer-previewing") || document.body.classList.contains("export-rendering")
}

type ProductGridZoneProps = {
  showWatermark?: boolean
  surfacePalette?: FlyerSurfacePalette
}

type ProductSlotEntry =
  | {
      kind: "product"
      key: string
      slotIndex: number
      productId: string
      product: Product
      baseProduct: Product
      state: ProductState
      layout: ProductGridLayout
      cell?: GridLayoutCell
      sizeVariant?: ProductCardSize
    }
  | {
      kind: "empty"
      key: string
      slotIndex: number
      productId: string
      state?: ProductState
      layout: ProductGridLayout
      cell?: GridLayoutCell
      sizeVariant?: ProductCardSize
    }

function normalizedCellToLayout(cell: GridLayoutCell, metrics: ReturnType<typeof createGridMetrics>, columns: number, rows: number): ProductGridLayout {
  const col = Math.round(cell.x * columns)
  const row = Math.round(cell.y * rows)
  const colSpan = Math.max(1, Math.round(cell.w * columns))
  const rowSpan = Math.max(1, Math.round(cell.h * rows))

  return {
    col,
    row,
    col_span: colSpan,
    row_span: rowSpan,
    x: cell.x * metrics.width,
    y: cell.y * metrics.height,
    w: cell.w * metrics.width,
    h: cell.h * metrics.height,
  }
}

function layoutToNormalizedCell(layout: ProductGridLayout, slotIndex: number, metrics: ReturnType<typeof createGridMetrics>): GridLayoutCell {
  return {
    slot_index: slotIndex,
    x: Math.max(0, Math.min(1, layout.x / metrics.width)),
    y: Math.max(0, Math.min(1, layout.y / metrics.height)),
    w: Math.max(0.01, Math.min(1, layout.w / metrics.width)),
    h: Math.max(0.01, Math.min(1, layout.h / metrics.height)),
  }
}

function putState(states: ProductState[], nextState: ProductState) {
  const found = states.some((state) => state.productId === nextState.productId)
  return found
    ? states.map((state) => (state.productId === nextState.productId ? nextState : state))
    : [...states, nextState]
}

export function ProductGridZone({ showWatermark = false, surfacePalette }: ProductGridZoneProps = {}) {
  const gridAreaRef = useRef<HTMLDivElement>(null)
  const dragStartRef = useRef<{ productId: string; slotIndex: number; layout: ProductGridLayout } | null>(null)
  const pointerDragRef = useRef<{
    productId: string
    slotIndex: number
    pointerId: number
    startClientX: number
    startClientY: number
    sourceLayout: ProductGridLayout
    latestLayout: ProductGridLayout
  } | null>(null)
  const [gridSize, setGridSize] = useState({ width: DEFAULT_GRID_WIDTH, height: DEFAULT_GRID_HEIGHT, scale: 1 })
  const [hovered, setHovered] = useState(false)
  const [hoveredProduct, setHoveredProduct] = useState<string | null>(null)
  const [editingProductId, setEditingProductId] = useState<string | null>(null)
  const [selectorSlotIndex, setSelectorSlotIndex] = useState<number | null>(null)
  const [liveLayouts, setLiveLayouts] = useState<ProductGridLayoutMap>({})
  const zones = useEditorStore((state) => state.zones)
  const grid = useEditorStore((state) => state.zones?.productGrid)
  const pricingSettings = useEditorStore((state) => state.zones?.pricing_settings)
  const products = useEditorStore((state) => (state.products.length ? state.products : sampleProducts))
  const productStates = useEditorStore((state) => state.productStates)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const isGridEditing = useEditorStore((state) => state.isGridEditing)
  const paperSize = useEditorStore((state) => state.paperSize)
  const setProducts = useEditorStore((state) => state.setProducts)
  const setProductStates = useEditorStore((state) => state.setProductStates)
  const selectElement = useEditorStore((state) => state.selectElement)
  const updateProductState = useEditorStore((state) => state.updateProductState)
  const updateZones = useEditorStore((state) => state.updateZones)
  const lang = useLang()
  const resolvedSurfacePalette = useMemo(() => surfacePalette ?? (zones ? resolveFlyerSurfacePalette(zones) : null), [surfacePalette, zones])
  const chromeSuppressed = isEditorChromeSuppressed()
  const showGridEditingChrome = isGridEditing && !chromeSuppressed

  useEffect(() => {
    const node = gridAreaRef.current
    if (!node) return
    const scaleNode = node.closest<HTMLElement>("[data-canvas-scale]")

    const syncSize = () => {
      const rect = node.getBoundingClientRect()
      const layoutWidth = node.clientWidth || rect.width
      const layoutHeight = node.clientHeight || rect.height
      const canvasScale = Number(scaleNode?.dataset.canvasScale)
      const scale = Number.isFinite(canvasScale) && canvasScale > 0 ? canvasScale : rect.width > 0 && layoutWidth > 0 ? rect.width / layoutWidth : 1
      if (layoutWidth > 0 && layoutHeight > 0) {
        setGridSize((current) => {
          const next = { width: layoutWidth, height: layoutHeight, scale }
          return (
            Math.abs(current.width - next.width) < 0.5 &&
            Math.abs(current.height - next.height) < 0.5 &&
            Math.abs(current.scale - next.scale) < 0.01
          ) ? current : next
        })
      }
    }

    syncSize()
    const observer = new ResizeObserver(syncSize)
    observer.observe(node)
    const mutationObserver = scaleNode ? new MutationObserver(syncSize) : null
    if (scaleNode) mutationObserver?.observe(scaleNode, { attributes: true, attributeFilter: ["data-canvas-scale"] })
    window.addEventListener("resize", syncSize)
    return () => {
      observer.disconnect()
      mutationObserver?.disconnect()
      window.removeEventListener("resize", syncSize)
    }
  }, [])

  const productById = useMemo(() => {
    const map = new Map<string, Product>()
    const localeCatalog = getProductLocaleCatalog()
    sampleProducts.forEach((product) => map.set(product.id, enrichProductLocale(product, product, localeCatalog)))
    products.forEach((product) => map.set(product.id, enrichProductLocale(product, product, localeCatalog)))
    return map
  }, [products])

  const inventoryProducts = useMemo(() => {
    const map = new Map<string, Product>()
    const localeCatalog = getProductLocaleCatalog()
    sampleProducts.forEach((product) => map.set(product.id, enrichProductLocale(product, product, localeCatalog)))
    products.forEach((product) => map.set(product.id, enrichProductLocale(product, product, localeCatalog)))
    return Array.from(map.values())
  }, [products])

  const stateByProductId = useMemo(() => new Map(productStates.map((state) => [state.productId, state])), [productStates])
  const gridProductIds = grid?.productIds
  const gridProductCount = grid?.productCount
  const gridColumns = grid?.columns
  const slotProductIds = useMemo(() => {
    if (!gridProductIds) return []
    return visibleSlotProductIds(
      gridProductIds,
      stateByProductId,
      () => sampleProducts.slice(0, gridProductCount ?? 0).map((product) => product.id)
    )
  }, [gridProductCount, gridProductIds, stateByProductId])

  // Prefer the active grid_layout's dimensions when present so the rendered
  // metrics match the (possibly repacked) layout — without this, a 6-product
  // grid_layout (3×2) would still render against the template's preset 5×3
  // metrics and leak empty cells.
  const layoutColumns = grid?.grid_layout?.columns
  const layoutRows = grid?.grid_layout?.rows
  const columns = useMemo(() => {
    if (layoutColumns && layoutColumns > 0) return layoutColumns
    if (!gridColumns || gridColumns === "auto") return DEFAULT_COLUMNS
    return gridColumns
  }, [gridColumns, layoutColumns])

  const rows = useMemo(() => {
    if (layoutRows && layoutRows > 0) return layoutRows
    return Math.max(1, Math.ceil(Math.max(slotProductIds.length, 1) / columns))
  }, [columns, layoutRows, slotProductIds.length])

  // Visible gutter between cards, scaled by paper size (A5 tighter → A3 roomier).
  // Drives every render path (uniform grid, mixed grid, quick-layout cells, and
  // the drag/snap metrics) so editor preview and export stay identical.
  const gutter = useMemo(() => resolveGridGutter(paperSize, grid?.cardSpacing), [grid?.cardSpacing, paperSize])

  const metrics = useMemo(() => createGridMetrics({
    width: gridSize.width,
    height: gridSize.height,
    columns,
    rows,
    gap: gutter,
  }), [columns, gutter, gridSize.height, gridSize.width, rows])

  const activeGridLayout = useMemo(() => {
    const layout = grid?.grid_layout
    if (!layout) return null
    const validation = validateGridLayout(layout)
    if (!validation.valid || layout.cells.length < slotProductIds.length) {
      if (process.env.NODE_ENV === "development" && validation.errors.length) {
        console.warn("Invalid product grid layout. Falling back to template grid.", validation.errors)
      }
      return null
    }
    if (layout.mode === "quick_layout") {
      const normalized = normalizeQuickLayoutToGridZone(layout, slotProductIds.length)
      const normalizedValidation = validateGridLayout(normalized)
      return normalizedValidation.valid ? normalized : null
    }
    return layout
  }, [grid?.grid_layout, slotProductIds.length])

  const quickCellBySlot = useMemo(() => {
    if (!activeGridLayout) return new Map<number, GridLayoutCell>()
    return new Map(activeGridLayout.cells.map((cell) => [cell.slot_index, cell]))
  }, [activeGridLayout])

  const slotEntries = useMemo<ProductSlotEntry[]>(() => {
    const entries: ProductSlotEntry[] = slotProductIds.map((productId, index) => {
      const baseProduct = productById.get(productId)
      const rawState = stateByProductId.get(productId)
      const state = rawState && baseProduct ? normalizeProductControls(rawState, baseProduct) : rawState
      const quickCell = quickCellBySlot.get(index)
      const layout = quickCell
        ? normalizedCellToLayout(quickCell, metrics, activeGridLayout?.columns ?? columns, activeGridLayout?.rows ?? rows)
        : normalizeLayout(state?.layout, index, metrics)
      const sizeVariant = quickCell ? getCardSizeKind(quickCell) : undefined

      if (!baseProduct || state?.removed_from_flyer || state?.hidden) {
        return {
          kind: "empty",
          key: `slot-${index}-${productId || "empty"}`,
          slotIndex: index,
          productId,
          state,
          layout,
          cell: quickCell,
          sizeVariant,
        }
      }

      return {
        kind: "product",
        key: productId,
        slotIndex: index,
        productId,
        baseProduct,
        state: state ?? normalizeProductControls(makeDefaultProductState(productId, index), baseProduct),
        product: mergeProductWithState(baseProduct, state),
        layout,
        cell: quickCell,
        sizeVariant,
      }
    })

    // Pad with trailing "+" Add Product slots so the user can re-add products
    // after removing some. When there's no active Quick Layout (the simple
    // uniform grid case), fill the current columns × rows grid with empties.
    // Cap at 20 to avoid runaway placeholders. With a Quick Layout active, the
    // layout cells already define exactly N slots — adding extras would break
    // the hand-tuned positions, so we skip padding in that case.
    const hasQuickLayout = activeGridLayout != null && activeGridLayout.cells.length > 0
    if (!hasQuickLayout) {
      const targetSlotCount = Math.max(entries.length, Math.min(20, columns * rows))
      for (let index = entries.length; index < targetSlotCount; index += 1) {
        entries.push({
          kind: "empty",
          key: `slot-empty-${index}`,
          slotIndex: index,
          productId: "",
          state: undefined,
          layout: normalizeLayout(undefined, index, metrics),
          cell: undefined,
          sizeVariant: undefined,
        })
      }
    }

    return entries
  }, [activeGridLayout, columns, metrics, productById, quickCellBySlot, rows, slotProductIds, stateByProductId])

  const productEntries = useMemo(() => slotEntries.filter((entry): entry is Extract<ProductSlotEntry, { kind: "product" }> => entry.kind === "product"), [slotEntries])
  const emptyEntries = useMemo(() => slotEntries.filter((entry): entry is Extract<ProductSlotEntry, { kind: "empty" }> => entry.kind === "empty"), [slotEntries])
  const layoutMap = useMemo<ProductGridLayoutMap>(() => Object.fromEntries(productEntries.map((entry) => [entry.productId, entry.layout])), [productEntries])
  const activeProductIds = useMemo(() => productEntries.map((entry) => entry.productId), [productEntries])
  const hasCustomLayouts = useMemo(() => slotEntries.some((entry) => Boolean(entry.state?.layout)), [slotEntries])

  if (!grid) return null

  const productGrid = grid
  const productCardRadius = resolveProductCardRadius(productGrid.cardRadius)
  const productImagePosition = productGrid.product_image_position
  const gridBackground = resolvedSurfacePalette?.gridBackground ?? productGrid.productAreaBackground
  const gridGutter = resolvedSurfacePalette?.gridGutter ?? gridBackground
  const gridBorder = resolvedSurfacePalette?.gridBorder ?? gridGutter
  const cardBorder = resolvedSurfacePalette?.cardBorder ?? gridBorder
  const gridAccent = gridBorder
  // Outer padding scales with paper size; inner half-gutter insets quick-layout
  // cards so they never touch and the gutter color shows between them.
  const outerPadding = resolveGridOuterPadding(paperSize)
  const cellGutter = gutter / 2
  const gridSurfaceStyle = {
    "--flyer-grid-bg": gridBackground,
    "--flyer-grid-gutter": gridGutter,
    "--flyer-grid-border": gridBorder,
    "--flyer-accent": gridAccent,
    "--flyer-price-badge-bg": resolvedSurfacePalette?.priceBadgeBackground ?? pricingSettings?.price_badge_color ?? productGrid.priceBadgeColor,
    "--flyer-card-border": cardBorder,
    background: gridBackground,
    borderColor: gridBorder,
    borderTopStyle: "solid",
    borderTopWidth: 0,
    padding: outerPadding,
  } as CSSProperties
  // Mixed layouts (mosaic/hero) render via a span-based CSS grid and take
  // precedence over the uniform / custom-drag paths below.
  // Count-aware: the mosaic / hero-mixed layout now tiles to the actual product
  // count (e.g. a clean 5-product mosaic) instead of a fixed 9/10-slot preset.
  const mixedPreset = getMixedPreset(grid.gridLayoutType, slotProductIds.length)
  const snapX = metrics.cellWidth + metrics.gap
  const snapY = metrics.cellHeight + metrics.gap
  const editingEntry = editingProductId ? productEntries.find((entry) => entry.productId === editingProductId) : undefined

  function saveLayout(productId: string, layout: ProductGridLayout) {
    updateProductState(productId, (current) => normalizeProductControls({ ...current, layout }, productById.get(productId)))
    if (activeGridLayout) {
      const slotIndex = slotEntries.find((entry) => entry.productId === productId)?.slotIndex ?? slotProductIds.indexOf(productId)
      const nextCell = layoutToNormalizedCell(layout, Math.max(0, slotIndex), metrics)
      const hasCell = activeGridLayout.cells.some((cell) => cell.slot_index === nextCell.slot_index)
      updateZones((oldZones) => ({
        ...oldZones,
        productGrid: {
          ...oldZones.productGrid,
          grid_layout: {
            ...activeGridLayout,
            mode: "freeform",
            base_layout_id: activeGridLayout.layout_id,
            cells: hasCell
              ? activeGridLayout.cells.map((cell) => (cell.slot_index === nextCell.slot_index ? nextCell : cell))
              : [...activeGridLayout.cells, nextCell],
            updated_at: new Date().toISOString(),
          },
        },
      }))
    }
  }

  function clampLayout(layout: ProductGridLayout) {
    return {
      ...layout,
      x: Math.max(0, Math.min(layout.x, Math.max(0, metrics.width - layout.w))),
      y: Math.max(0, Math.min(layout.y, Math.max(0, metrics.height - layout.h))),
    }
  }

  function eventToGridPoint(event: MouseEvent | TouchEvent) {
    const rect = gridAreaRef.current?.getBoundingClientRect()
    if (!rect) return null

    const point = "changedTouches" in event
      ? event.changedTouches[0]
      : "clientX" in event
        ? event
        : null

    if (!point) return null
    const scale = gridSize.scale > 0 ? gridSize.scale : 1
    return {
      x: (point.clientX - rect.left) / scale,
      y: (point.clientY - rect.top) / scale,
    }
  }

  function layoutFromPoint(layout: ProductGridLayout, point: { x: number; y: number }) {
    return clampLayout({
      ...layout,
      x: point.x - layout.w / 2,
      y: point.y - layout.h / 2,
    })
  }

  function setLiveLayout(productId: string, layout: ProductGridLayout) {
    setLiveLayouts((current) => ({ ...current, [productId]: layout }))
  }

  function clearLiveLayout(productId: string) {
    setLiveLayouts((current) => {
      if (!current[productId]) return current
      const next = { ...current }
      delete next[productId]
      return next
    })
  }

  function statesWithCurrentLayouts() {
    return slotEntries.reduce((states, entry) => {
      const state = entry.state ?? makeDefaultProductState(entry.productId, entry.slotIndex)
      return putState(states, normalizeProductControls({ ...state, layout: entry.layout, positionIndex: entry.slotIndex, slot_index: entry.slotIndex }, productById.get(entry.productId)))
    }, [...productStates])
  }

  function applySlotResult(productIds: string[], nextStates: ProductState[]) {
    setProductStates(nextStates)
    updateZones((oldZones) => ({
      ...oldZones,
      productGrid: {
        ...oldZones.productGrid,
        productIds,
        productCount: productIds.length,
      },
    }))
  }

  function removeFromFlyer(productId: string) {
    // Hard-remove: drop the productId from the grid's productIds list so the
    // remaining cards compact (6 products → 3×2, 9 → 3×3, 12 → 4×3, etc. via
    // the editor-store's normalizeProductGridLayout). Soft-marking with
    // removed_from_flyer left empty `+` placeholders that customers shouldn't
    // see and that no longer matched user expectations on launch-ready UX.
    updateZones((oldZones) => {
      const filteredIds = oldZones.productGrid.productIds.filter((id) => id !== productId)
      return {
        ...oldZones,
        productGrid: {
          ...oldZones.productGrid,
          productIds: filteredIds,
          productCount: filteredIds.length,
          // Drop the stale layout so the normalizer rebuilds at the new slot count.
          grid_layout: undefined,
        },
      }
    })
    if (selectedElement.type === "product" && selectedElement.productId === productId) {
      selectElement({ type: "grid" })
    }
  }

  function updateCardColor(productId: string, color: string) {
    updateProductState(productId, (state) => normalizeProductControls({
      ...state,
      card_background_color: color,
      card_background_color_override: true,
    }, productById.get(productId)))
  }

  function resetCardColor(productId: string) {
    updateProductState(productId, (state) => normalizeProductControls({
      ...state,
      card_background_color: DEFAULT_PRODUCT_CARD_BACKGROUND,
      card_background_color_override: false,
    }, productById.get(productId)))
  }

  function updateCardTransparent(productId: string, card_transparent: boolean) {
    updateProductState(productId, (state) => normalizeProductControls({ ...state, card_transparent }, productById.get(productId)))
  }

  function openEditor(productId: string) {
    selectElement({ type: "product", productId })
    setEditingProductId(productId)
  }

  function insertProduct(product: Product, slotIndex: number) {
    if (!products.some((item) => item.id === product.id)) {
      setProducts([...products, product])
    }
    const result = insertProductIntoSlot({
      productIds: slotProductIds,
      productStates: statesWithCurrentLayouts(),
      productId: product.id,
      slotIndex,
    })
    applySlotResult(result.productIds, result.productStates)
    setSelectorSlotIndex(null)
    selectElement({ type: "product", productId: product.id })
  }

  function moveToEmptySlot(productId: string, emptyEntry: Extract<ProductSlotEntry, { kind: "empty" }>) {
    const sourceEntry = productEntries.find((entry) => entry.productId === productId)
    if (!sourceEntry) return

    const nextProductIds = [...slotProductIds]
    nextProductIds[sourceEntry.slotIndex] = emptyEntry.productId
    nextProductIds[emptyEntry.slotIndex] = productId

    let nextStates = statesWithCurrentLayouts()
    const productState = nextStates.find((state) => state.productId === productId) ?? makeDefaultProductState(productId, emptyEntry.slotIndex)
    nextStates = putState(nextStates, normalizeProductControls({
      ...productState,
      positionIndex: emptyEntry.slotIndex,
      slot_index: emptyEntry.slotIndex,
      removed_from_flyer: false,
      hidden: false,
      layout: emptyEntry.layout,
    }, productById.get(productId)))

    if (emptyEntry.productId) {
      const placeholderState = nextStates.find((state) => state.productId === emptyEntry.productId) ?? makeDefaultProductState(emptyEntry.productId, sourceEntry.slotIndex)
      nextStates = putState(nextStates, markProductRemoved({ ...placeholderState, layout: sourceEntry.layout }, sourceEntry.slotIndex))
    }

    applySlotResult(nextProductIds, nextStates)
  }

  function swapProducts(sourceProductId: string, targetProductId: string) {
    const result = swapProductSlots({
      productIds: slotProductIds,
      productStates: statesWithCurrentLayouts(),
      sourceProductId,
      targetProductId,
    })
    applySlotResult(result.productIds, result.productStates)
  }

  function handleDragStart(productId: string, slotIndex: number, x?: number, y?: number) {
    selectElement({ type: "product", productId })
    const layout = layoutMap[productId]
    const startLayout = typeof x === "number" && typeof y === "number"
      ? cellToLayout(metrics, layoutToCell({ ...layout, x, y }, metrics))
      : layout
    dragStartRef.current = { productId, slotIndex, layout: startLayout }
  }

  function isInteractiveDragTarget(target: EventTarget | null) {
    return target instanceof HTMLElement && Boolean(target.closest("button, input, select, textarea, a, [role='button'], .product-card-toolbar, .product-rnd-handle"))
  }

  function handlePointerDragStart(event: ReactPointerEvent<HTMLDivElement>, entry: Extract<ProductSlotEntry, { kind: "product" }>) {
    if (!isGridEditing || event.button !== 0 || isInteractiveDragTarget(event.target)) return

    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    selectElement({ type: "product", productId: entry.productId })
    dragStartRef.current = { productId: entry.productId, slotIndex: entry.slotIndex, layout: entry.layout }
    pointerDragRef.current = {
      productId: entry.productId,
      slotIndex: entry.slotIndex,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      sourceLayout: entry.layout,
      latestLayout: entry.layout,
    }
  }

  function handlePointerDragMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = pointerDragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    event.preventDefault()
    event.stopPropagation()
    const scale = gridSize.scale > 0 ? gridSize.scale : 1
    const nextLayout = clampLayout({
      ...drag.sourceLayout,
      x: drag.sourceLayout.x + (event.clientX - drag.startClientX) / scale,
      y: drag.sourceLayout.y + (event.clientY - drag.startClientY) / scale,
    })
    drag.latestLayout = nextLayout
    setLiveLayout(drag.productId, nextLayout)
  }

  function handlePointerDragEnd(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = pointerDragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.releasePointerCapture(event.pointerId)
    pointerDragRef.current = null
    clearLiveLayout(drag.productId)
    handleDragStop(drag.productId, drag.latestLayout.x, drag.latestLayout.y, {
      x: drag.latestLayout.x + drag.latestLayout.w / 2,
      y: drag.latestLayout.y + drag.latestLayout.h / 2,
    })
  }

  function handleDragStop(productId: string, x: number, y: number, dropPoint?: { x: number; y: number } | null) {
    const currentLayout = layoutMap[productId]
    const sourceLayout = dragStartRef.current?.productId === productId ? dragStartRef.current.layout : currentLayout
    const proposedLayout = dropPoint ? layoutFromPoint(currentLayout, dropPoint) : { ...currentLayout, x, y }
    const candidate = cellToLayout(metrics, layoutToCell(proposedLayout, metrics))
    const dropCenter = dropPoint ?? { x: x + currentLayout.w / 2, y: y + currentLayout.h / 2 }
    const targetId = findLayoutAtPoint(layoutMap, dropCenter) ?? findOverlappingLayout(layoutMap, productId, candidate)

    if (targetId && targetId !== productId) {
      swapProducts(productId, targetId)
      dragStartRef.current = null
      return
    }

    const targetEmptySlot = emptyEntries.find((entry) => {
      const pointInside = dropCenter.x >= entry.layout.x && dropCenter.x <= entry.layout.x + entry.layout.w && dropCenter.y >= entry.layout.y && dropCenter.y <= entry.layout.y + entry.layout.h
      const overlap = findOverlappingLayout({ [entry.key]: entry.layout }, productId, candidate) === entry.key
      return pointInside || overlap
    })

    if (targetEmptySlot) {
      moveToEmptySlot(productId, targetEmptySlot)
      dragStartRef.current = null
      return
    }

    saveLayout(productId, canPlaceLayout(layoutMap, productId, candidate) ? candidate : sourceLayout)
    dragStartRef.current = null
  }

  function getFittedResizeLayout(productId: string, width: number, height: number) {
    // Resize ONLY the selected card's cell. Shrink the requested span until it
    // fits the grid without overlapping any other card, so neighbours are never
    // moved, cropped, or repacked into broken rows. The card's own cell is always
    // free, so 1x1 at its anchor is the guaranteed fallback (no snap-to-default
    // jump, no layout breakage).
    const sourceLayout = layoutMap[productId]
    const requested = layoutToCell({ x: sourceLayout.x, y: sourceLayout.y, w: width, h: height }, metrics)
    const fitted = fitCellWithoutOverlap(layoutMap, productId, requested, metrics)
    return cellToLayout(metrics, fitted)
  }

  function handleResizeStop(productId: string, width: number, height: number) {
    saveLayout(productId, getFittedResizeLayout(productId, width, height))
  }

  function renderProductCard(entry: Extract<ProductSlotEntry, { kind: "product" }>, sizeVariant: ProductCardSize = "medium") {
    const { product, state } = entry
    const selected = selectedElement.type === "product" && selectedElement.productId === product.id
    // Hover-only: do NOT couple toolbar/overlay visibility to selection.
    // Selection still shows a subtle ring on the card (see ProductCard isSelected).
    const suppressSelectedEditChrome = showGridEditingChrome && selected
    const toolbarVisible = !chromeSuppressed && hoveredProduct === product.id && !suppressSelectedEditChrome
    const overlayVisible = !chromeSuppressed && hoveredProduct === product.id && !suppressSelectedEditChrome
    const productName = pickLang(product.name, product.name_mr, lang) ?? product.name
    const priceValues = getProductPriceValues(product, state)
    const productUnit = localizeUnit(pickLang(priceValues.unit || undefined, product.unit_mr, lang), lang)
    const cardBackground = resolveProductCardBackground({
      productOverrideBackground: state.card_background_color,
      productOverrideEnabled: state.card_background_color_override,
      globalCardBackground: productGrid.globalCardBackground,
      templateCardBackground: resolvedSurfacePalette?.cardBackground ?? productGrid.cardBackground,
      fallback: DEFAULT_PRODUCT_CARD_BACKGROUND,
    })
    const pricing = resolveProductPricingSettings(pricingSettings, state)
    const hasProductPriceBackground = state.use_global_pricing === false && Boolean(state.per_product_colors?.price_bg)
    const priceBadgeBackground = hasProductPriceBackground ? pricing.price_badge_color : resolvedSurfacePalette?.priceBadgeBackground ?? pricing.price_badge_color
    const priceBadgeText = pricing.price_text_color ?? resolvedSurfacePalette?.priceBadgeText ?? "#FFFFFF"
    const imagePosition = combineProductImagePosition(productImagePosition, state.image_offset_x, state.image_offset_y)
    const productNameBackground = productGrid.productNameBackground ?? resolvedSurfacePalette?.productNameBackground
    const productNameTextColor = productGrid.productNameTextColor ?? resolvedSurfacePalette?.productNameTextColor ?? "#111827"

    return (
      <>
        <ProductCard
          id={product.id}
          image_url={product.image_url ?? null}
          name={productName}
          sale_price={priceValues.hasSalePrice ? priceValues.salePrice : null}
          regular_price={priceValues.mrp > 0 ? priceValues.mrp : null}
          unit={productUnit}
          language={lang}
          badgeStyle={productGrid.priceBadgeStyle}
          badgeColor={priceBadgeBackground}
          priceBadgeText={priceBadgeText}
          mrpBadgeColor={pricing.mrp_badge_color}
          discountBadgeBg={pricing.offer_badge_color}
          borderColor={cardBorder}
          cardBackground={cardBackground}
          productNameBackground={productNameBackground}
          productNameTextColor={productNameTextColor}
          cardTransparent={state.card_transparent}
          cardRadius={productCardRadius}
          imageScale={(productGrid.imageScale ?? DEFAULT_PRODUCT_IMAGE_SCALE) * ((state.image_scale ?? 100) / 100) || DEFAULT_PRODUCT_IMAGE_SCALE}
          imageOffsetX={imagePosition.x}
          imageOffsetY={imagePosition.y}
          showPrice={Boolean(pricing.show_price)}
          showMRP={Boolean(pricing.show_mrp)}
          showDiscount={Boolean(pricing.show_offer_badge)}
          showName={productGrid.showProductName}
          testId={`product-card-${entry.slotIndex}`}
          priceBadgeSize={pricing.price_badge_size}
          mrpBadgeSize={pricing.mrp_badge_size}
          pricingContainerStyle={pricing.price_tag_style}
          pricingContainerSize={state.use_global_pricing === false ? state.pricing_container_size : 0}
          offerBadgeType={pricing.offer_badge_type}
          customOfferText={pricing.custom_offer_text}
          offerBadgeSize={pricing.offer_badge_size}
          priceBlockPosition={pricing.price_block_position}
          offerBadgeBlockPosition={pricing.offer_badge_block_position}
          productNameFontSize={state.product_name_font_size}
          sizeVariant={sizeVariant}
          isSelected={selected && !isGridEditing && !chromeSuppressed}
          onSelect={() => selectElement({ type: "product", productId: product.id })}
        />
        {overlayVisible ? (
          <div
            data-testid={`product-edit-overlay-${entry.slotIndex}`}
            aria-hidden={!overlayVisible}
            className={
              // z-40 sits ABOVE the price/MRP/offer badges (z-30) so the hover edit
              // overlay is never hidden behind the price tag.
              // The veil stays click-through so card selection and drag/swap keep
              // working; only the center edit button is clickable.
              // pb-10 keeps the centered pencil stack clear of the bottom-anchored toolbar.
              isGridEditing
                ? "selection-chrome pointer-events-none absolute inset-0 z-40 flex cursor-pointer flex-col items-center justify-center gap-1.5 bg-[#2D3340]/45 pb-10"
                : "selection-chrome pointer-events-none absolute inset-0 z-40 flex cursor-pointer flex-col items-center justify-center gap-1.5 bg-[#2D3340]/45 pb-10"
            }
            style={{ borderRadius: productCardRadius }}
            onMouseDown={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation()
              openEditor(product.id)
            }}
          >
            <button
              type="button"
              aria-label={`Edit ${productName}`}
              data-testid={`product-edit-overlay-button-${entry.slotIndex}`}
              className="pointer-events-auto relative z-50 flex flex-col items-center gap-1.5 text-white"
              onMouseDown={(event) => event.stopPropagation()}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation()
                openEditor(product.id)
              }}
            >
              <span className="grid size-9 place-items-center rounded-full border-2 border-white/90 bg-white/15 shadow-sm">
                <Pencil className="size-3.5" />
              </span>
              <span className="text-[11px] font-bold drop-shadow">Edit Product</span>
            </button>
          </div>
        ) : null}
        {!chromeSuppressed && !suppressSelectedEditChrome ? (
          <ProductCardToolbar
            color={cardBackground}
            transparent={Boolean(state.card_transparent)}
            visible={toolbarVisible}
            onColorChange={(color) => updateCardColor(product.id, color)}
            onColorReset={() => resetCardColor(product.id)}
            onTransparentChange={(transparent) => updateCardTransparent(product.id, transparent)}
            onEdit={() => openEditor(product.id)}
            onDelete={() => removeFromFlyer(product.id)}
          />
        ) : null}
        {selected && showGridEditingChrome ? (
          <div
            data-testid={`product-selection-chrome-${entry.slotIndex}`}
            aria-hidden
            className="selection-chrome pointer-events-none absolute inset-0 z-[70] rounded-xl border-[3px] border-[#00AEEF]"
            style={{
              borderRadius: productCardRadius,
              boxShadow: "0 0 0 2px rgba(255,255,255,0.95), 0 0 18px rgba(0,174,239,0.65)",
            }}
          />
        ) : selected && !chromeSuppressed ? (
          <SelectionOutline label="" active className="rounded-xl" />
        ) : showGridEditingChrome ? (
          // Subtle "editable" outline on non-selected cards while editing the grid.
          <div className="selection-chrome pointer-events-none absolute inset-0 z-20 rounded-xl border border-dashed border-[#00AEEF]/40" aria-hidden />
        ) : null}
      </>
    )
  }

  // Span-based CSS grid for mosaic / hero layouts. Only the first N products
  // (preset slot count) are shown; the rest stay in productIds (preserved, just
  // not rendered) so switching back to a uniform layout restores them.
  function renderMixedGrid(preset: MixedGridPreset) {
    const slotByIndex = new Map(preset.slots.map((slot) => [slot.slot, slot]))
    const visible = slotEntries.filter((entry) => slotByIndex.has(entry.slotIndex))
    // Any grid cell not covered by a product slot (only happens for counts that
    // can't tile cleanly) becomes an Add-product slot so the user can fill it.
    // Editor-only (AddProductSlot is selection-chrome, hidden on export).
    const occupied = new Set<string>()
    preset.slots.forEach((slot) => {
      for (let r = slot.row; r < slot.row + slot.rowSpan; r += 1) {
        for (let c = slot.col; c < slot.col + slot.colSpan; c += 1) occupied.add(`${c},${r}`)
      }
    })
    const addCells: { col: number; row: number; slotIndex: number }[] = []
    if (!chromeSuppressed) {
      let nextAddIndex = preset.slots.length
      for (let r = 0; r < preset.rows; r += 1) {
        for (let c = 0; c < preset.columns; c += 1) {
          if (!occupied.has(`${c},${r}`)) addCells.push({ col: c, row: r, slotIndex: nextAddIndex++ })
        }
      }
    }
    return (
      <div
        data-testid="mixed-grid"
        data-layout-type={preset.type}
        className="grid h-full min-h-0"
        style={{
          gridTemplateColumns: `repeat(${preset.columns}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${preset.rows}, minmax(0, 1fr))`,
          gap: gutter,
        }}
      >
        {visible.map((entry) => {
          const slot = slotByIndex.get(entry.slotIndex)
          if (!slot) return null
          return (
            <div
              key={entry.key}
              className="relative min-h-0 min-w-0"
              style={{
                gridColumn: `${slot.col + 1} / span ${slot.colSpan}`,
                gridRow: `${slot.row + 1} / span ${slot.rowSpan}`,
              }}
              onMouseEnter={() => entry.kind === "product" && setHoveredProduct(entry.productId)}
              onMouseLeave={() => entry.kind === "product" && setHoveredProduct(null)}
            >
              {renderSlotContent(entry, slotSize(slot))}
            </div>
          )
        })}
        {addCells.map((cell) => (
          <div
            key={`mixed-add-${cell.slotIndex}`}
            className="relative min-h-0 min-w-0"
            style={{ gridColumn: `${cell.col + 1} / span 1`, gridRow: `${cell.row + 1} / span 1` }}
          >
            <AddProductSlot slotIndex={cell.slotIndex} compact={preset.slots.length > 10} onAdd={setSelectorSlotIndex} />
          </div>
        ))}
      </div>
    )
  }

  function renderSlotContent(entry: ProductSlotEntry, sizeVariant: ProductCardSize = "medium") {
    if (entry.kind === "empty") {
      return <AddProductSlot slotIndex={entry.slotIndex} compact={slotEntries.length > 10} onAdd={setSelectorSlotIndex} />
    }

    return renderProductCard(entry, sizeVariant)
  }

  function renderAbsoluteSlot(entry: ProductSlotEntry, withRnd: boolean) {
    const layout = entry.kind === "product" ? liveLayouts[entry.productId] ?? entry.layout : entry.layout
    // Quick-layout cells tile to full cell size, so inset the card by a half
    // gutter on every side — adjacent cards then leave a full gutter of grid
    // background between them instead of touching edge-to-edge. Drag/custom
    // layouts already bake the gutter into their x/y/w/h via the grid metrics.
    const heightScalePad = Math.max(0, 1 - (grid?.cardHeightScale ?? 1)) * 12
    const slotPad = entry.cell ? cellGutter : 0
    const content = (
      <div
        className="relative h-full"
        style={{
          paddingTop: slotPad + heightScalePad,
          paddingBottom: slotPad + heightScalePad,
          paddingLeft: slotPad,
          paddingRight: slotPad,
        }}
        onMouseEnter={() => entry.kind === "product" && setHoveredProduct(entry.productId)}
        onMouseLeave={() => entry.kind === "product" && setHoveredProduct(null)}
      >
        {renderSlotContent(entry, entry.sizeVariant ?? "medium")}
      </div>
    )

    if (entry.kind !== "product" || !withRnd) {
      const slotStyle = entry.cell
        ? {
            left: `${entry.cell.x * 100}%`,
            top: `${entry.cell.y * 100}%`,
            width: `${entry.cell.w * 100}%`,
            height: `${entry.cell.h * 100}%`,
          }
        : { transform: `translate(${layout.x}px, ${layout.y}px)`, width: layout.w, height: layout.h }

      return (
        <div
          key={entry.key}
          data-testid={`quick-layout-slot-${entry.slotIndex}`}
          className="product-card-layout absolute"
          style={slotStyle}
        >
          {content}
        </div>
      )
    }

    const selected = selectedElement.type === "product" && selectedElement.productId === entry.productId
    return (
      <Rnd
        key={entry.key}
        data-testid={`quick-layout-slot-${entry.slotIndex}`}
        bounds="parent"
        dragGrid={[1, 1]}
        resizeGrid={[snapX, snapY]}
        scale={gridSize.scale}
        size={{ width: layout.w, height: layout.h }}
        position={{ x: layout.x, y: layout.y }}
        minWidth={metrics.cellWidth}
        minHeight={metrics.cellHeight}
        maxWidth={metrics.width}
        maxHeight={metrics.height}
        enableResizing={selected && showGridEditingChrome ? SELECTED_PRODUCT_RESIZE_HANDLES : false}
        resizeHandleClasses={SELECTED_PRODUCT_RESIZE_HANDLE_CLASSES}
        className={`product-card-layout absolute ${selected && showGridEditingChrome ? "z-[65]" : ""}`}
        disableDragging
        onClick={(event: ReactMouseEvent<HTMLDivElement>) => {
          event.stopPropagation()
          selectElement({ type: "product", productId: entry.productId })
        }}
        onMouseEnter={() => setHoveredProduct(entry.productId)}
        onMouseLeave={() => setHoveredProduct(null)}
        onPointerDown={(event: ReactPointerEvent<HTMLDivElement>) => handlePointerDragStart(event, entry)}
        onPointerMove={(event: ReactPointerEvent<HTMLDivElement>) => handlePointerDragMove(event)}
        onPointerUp={(event: ReactPointerEvent<HTMLDivElement>) => handlePointerDragEnd(event)}
        onPointerCancel={(event: ReactPointerEvent<HTMLDivElement>) => handlePointerDragEnd(event)}
        onDragStart={(_, data) => handleDragStart(entry.productId, entry.slotIndex, data.x, data.y)}
        onDrag={(event, data) => {
          const point = eventToGridPoint(event)
          const previewLayout = point ? layoutFromPoint(entry.layout, point) : { ...entry.layout, x: data.x, y: data.y }
          setLiveLayout(entry.productId, previewLayout)
        }}
        onDragStop={(event, data) => {
          const point = eventToGridPoint(event)
          clearLiveLayout(entry.productId)
          handleDragStop(entry.productId, data.x, data.y, point)
        }}
        onResizeStart={() => selectElement({ type: "product", productId: entry.productId })}
        onResize={(_, __, ref) => setLiveLayout(entry.productId, getFittedResizeLayout(entry.productId, ref.offsetWidth, ref.offsetHeight))}
        onResizeStop={(_, __, ref) => {
          clearLiveLayout(entry.productId)
          handleResizeStop(entry.productId, ref.offsetWidth, ref.offsetHeight)
        }}
      >
        {content}
      </Rnd>
    )
  }

  return (
    <>
      <section
        data-testid="zone-grid"
        className="relative h-full min-h-0 p-3"
        style={gridSurfaceStyle}
        onClick={(event) => {
          event.stopPropagation()
          selectElement({ type: "grid" })
        }}
        onContextMenu={(event) => event.preventDefault()}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {showGridEditingChrome ? (
          <div
            data-editor-only="true"
            data-testid="grid-edit-hint"
            className="editor-chrome pointer-events-none absolute left-1/2 top-2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#2D3340]/90 px-3 py-1 text-[11px] font-semibold text-white shadow-md"
          >
            Grid edit mode: drag to move • resize from corners
          </div>
        ) : null}
        <div ref={gridAreaRef} className={`relative h-full min-h-0 ${showGridEditingChrome ? "overflow-visible" : "overflow-hidden"}`} style={{ background: "var(--flyer-grid-gutter)" }}>
        {activeGridLayout ? (
          slotEntries.map((entry) => renderAbsoluteSlot(entry, showGridEditingChrome))
        ) : mixedPreset ? (
            renderMixedGrid(mixedPreset)
          ) : showGridEditingChrome || hasCustomLayouts ? (
            slotEntries.map((entry) => renderAbsoluteSlot(entry, showGridEditingChrome))
          ) : (
            <div
              className="grid h-full min-h-0"
              style={{
                gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
                gridAutoRows: "minmax(0, 1fr)",
                gap: gutter,
              }}
            >
              {slotEntries.map((entry) => (
                <div
                  key={entry.key}
                  className="relative min-h-0 min-w-0"
                  onMouseEnter={() => entry.kind === "product" && setHoveredProduct(entry.productId)}
                  onMouseLeave={() => entry.kind === "product" && setHoveredProduct(null)}
                >
                  {renderSlotContent(entry)}
                </div>
              ))}
              {/* Fill the trailing cells of a partial last row (e.g. 15 products in
                  a 4-column grid → one spare cell) with Add-product slots so the
                  user can keep adding. Editor-only (selection-chrome hides them on
                  export); grid cell geometry is fixed by the template, so export is
                  unaffected. */}
              {!chromeSuppressed
                ? Array.from({ length: Math.max(0, columns * rows - slotEntries.length) }, (_, offset) => {
                    const slotIndex = slotEntries.length + offset
                    return (
                      <div key={`uniform-add-${slotIndex}`} className="relative min-h-0 min-w-0">
                        <AddProductSlot slotIndex={slotIndex} compact={slotEntries.length > 10} onAdd={setSelectorSlotIndex} />
                      </div>
                    )
                  })
                : null}
            </div>
          )}
          <FlyerWatermark visible={showWatermark} />
        </div>
        <SelectionOutline label="Product Grid" active={showGridEditingChrome && selectedElement.type === "grid"} hovered={showGridEditingChrome && hovered && selectedElement.type !== "product"} />
      </section>

      <EditProductModal
        open={Boolean(editingProductId)}
        product={editingEntry?.baseProduct ?? null}
        state={editingEntry?.state}
        productGrid={productGrid}
        pricingSettings={pricingSettings}
        language={lang}
        onOpenChange={(open) => !open && setEditingProductId(null)}
        onChange={(nextState) => updateProductState(nextState.productId, () => nextState)}
        onRemove={removeFromFlyer}
      />
      <ProductSelectorModal
        open={selectorSlotIndex !== null}
        slotIndex={selectorSlotIndex}
        products={inventoryProducts}
        activeProductIds={activeProductIds}
        onOpenChange={(open) => !open && setSelectorSlotIndex(null)}
        onSelect={insertProduct}
      />
    </>
  )
}
