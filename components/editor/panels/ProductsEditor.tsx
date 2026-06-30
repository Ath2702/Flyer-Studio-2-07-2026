"use client"

import { useMemo, useState } from "react"
import { AlertTriangle, ChevronDown, ChevronRight, ImageIcon, Package, Plus, Tag } from "lucide-react"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { BadgePositionControl } from "@/components/editor/controls/BadgePositionControl"
import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { PanelAccentLabel } from "@/components/editor/controls/PanelAccentLabel"
import { PricePositionControl } from "@/components/editor/controls/PricePositionControl"
import { ProductPositionControl } from "@/components/editor/controls/ProductPositionControl"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"
import { ProductLibraryModal } from "@/components/editor/modals/ProductLibraryModal"
import { ChooseFromBasketsButton } from "@/components/editor/panels/ChooseFromBasketsButton"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatInr, getProductPriceValues, isInvalidDiscountPricing, normalizePricingSettings, resolveProductPricingSettings } from "@/lib/discount"
import { useEditorStore } from "@/lib/editor-store"
import { clampProductImagePosition } from "@/lib/product-image-position"
import { hasExplicitProductCardBackgroundOverride } from "@/lib/product-card-background"
import { DEFAULT_PRODUCT_IMAGE_SCALE } from "@/lib/product-controls"
import { syncFlyerProductToInventory } from "@/lib/inventory-sync"
import { cn } from "@/lib/utils"
import { resolveProductImage } from "@/lib/resolve-product-image"
import { sampleProducts } from "@/lib/sample-data"
import { visibleSlotProductIds } from "@/lib/flyer/grid-slots"
import type { OfferBadgeType, PriceTagStyle, PricingSettings, Product, ProductState } from "@/lib/types"

// Per-product offer badge chips (mutually exclusive). "Flyer default" follows the
// flyer-wide badge; any other choice overrides just this product. Buy 1 Get 1 is
// standalone (MRP/discount are hidden on the card when it's active).
type ProductBadgeChoice = "default" | "save" | "percentage" | "bogo" | "none"
const OFFER_BADGE_CHIPS: ReadonlyArray<{ value: ProductBadgeChoice; label: string }> = [
  { value: "default", label: "Flyer default" },
  { value: "save", label: "SAVE" },
  { value: "percentage", label: "% OFF" },
  { value: "bogo", label: "Buy 1 Get 1" },
  { value: "none", label: "No badge" },
]

function numberValue(value: string) {
  if (value.trim() === "") return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function hasOverrideValue(state: ProductState | undefined, key: keyof ProductState["override"]) {
  return Boolean(state?.override && Object.prototype.hasOwnProperty.call(state.override, key))
}

function editableNumberValue(value?: number | null) {
  return value === undefined || value === null ? "" : String(value)
}

type ProductEditorRow =
  | {
      kind: "product"
      slotIndex: number
      product: Product
      state?: ProductState
      invalidDiscount: boolean
      edited: boolean
    }
  | {
      kind: "empty"
      slotIndex: number
    }

function hasFlyerEdits(state?: ProductState) {
  if (!state) return false
  return Boolean(
    state.custom_image_url ||
      state.image_url ||
      hasExplicitProductCardBackgroundOverride(state.card_background_color, state.card_background_color_override) ||
      state.card_transparent ||
      state.use_global_pricing === false ||
      Object.values(state.override ?? {}).some((value) => value !== undefined && value !== null && value !== "")
  )
}

export function ProductsEditor() {
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [librarySlotIndex, setLibrarySlotIndex] = useState<number | null>(null)
  const [expandedSlotIndex, setExpandedSlotIndex] = useState<number | null>(null)
  const zones = useEditorStore((state) => state.zones)
  const productGrid = useEditorStore((state) => state.zones?.productGrid)
  const updateZones = useEditorStore((state) => state.updateZones)
  const products = useEditorStore((state) => (state.products.length ? state.products : sampleProducts))
  const productStates = useEditorStore((state) => state.productStates)
  const updateProduct = useEditorStore((state) => state.updateProduct)
  const updateProductState = useEditorStore((state) => state.updateProductState)
  const updateZonesPreview = useEditorStore((state) => state.updateZonesPreview)

  const globalPricing = useMemo(
    () => normalizePricingSettings(zones?.pricing_settings, zones?.productGrid),
    [zones?.pricing_settings, zones?.productGrid]
  )

  function applyGlobalPricing(patch: Partial<PricingSettings>) {
    updateZones((z) => ({ ...z, pricing_settings: { ...normalizePricingSettings(z.pricing_settings, z.productGrid), ...patch } }))
  }

  // One-tap per-product badge selection. "default" reverts to the flyer badge;
  // any other choice overrides only this product. "none" hides the badge.
  function selectProductBadge(productId: string, choice: ProductBadgeChoice) {
    if (choice === "default") {
      setUseGlobalPricing(productId, true)
      return
    }
    if (choice === "none") {
      updateProductPricing(productId, { offer_badge_type: "none", show_offer_badge: false })
      return
    }
    updateProductPricing(productId, { offer_badge_type: choice, show_offer_badge: true })
  }

  function activeProductBadge(state?: ProductState): ProductBadgeChoice {
    if (!state || state.use_global_pricing !== false) return "default"
    if (state.show_offer_badge === false) return "none"
    const type = state.offer_badge_type
    return type === "save" || type === "percentage" || type === "bogo" ? type : "save"
  }

  function setUseGlobalPricing(productId: string, useGlobal: boolean) {
    updateProductState(productId, (state) => {
      if (useGlobal) return { ...state, use_global_pricing: true }

      return {
        ...state,
        use_global_pricing: false,
        show_price: state.show_price ?? globalPricing.show_price,
        show_mrp: state.show_mrp ?? globalPricing.show_mrp,
        show_offer_badge: state.show_offer_badge ?? globalPricing.show_offer_badge,
        offer_badge_type: state.offer_badge_type ?? globalPricing.offer_badge_type,
        custom_offer_text: state.custom_offer_text ?? globalPricing.custom_offer_text,
      }
    })
  }

  function updateProductPricing(productId: string, patch: Partial<PricingSettings>) {
    updateProductState(productId, (state) => ({
      ...state,
      use_global_pricing: false,
      show_price: patch.show_price ?? state.show_price ?? globalPricing.show_price,
      show_mrp: patch.show_mrp ?? state.show_mrp ?? globalPricing.show_mrp,
      show_offer_badge: patch.show_offer_badge ?? state.show_offer_badge ?? globalPricing.show_offer_badge,
      offer_badge_type: patch.offer_badge_type ?? state.offer_badge_type ?? globalPricing.offer_badge_type,
      custom_offer_text: patch.custom_offer_text ?? state.custom_offer_text ?? globalPricing.custom_offer_text,
    }))
  }

  const productRows = useMemo<ProductEditorRow[]>(() => {
    const productById = new Map(products.map((product) => [product.id, product]))
    sampleProducts.forEach((product) => {
      if (!productById.has(product.id)) productById.set(product.id, product)
    })
    const stateById = new Map(productStates.map((state) => [state.productId, state]))
    const slotIds = visibleSlotProductIds(
      productGrid?.productIds ?? [],
      stateById,
      () => sampleProducts.slice(0, productGrid?.productCount ?? 0).map((product) => product.id)
    )

    return slotIds.map((productId, slotIndex) => {
      const product = productById.get(productId)
      const state = stateById.get(productId)
      if (!product || state?.removed_from_flyer || state?.hidden) return { kind: "empty", slotIndex }

      const pricing = resolveProductPricingSettings(globalPricing, state)
      const priceValues = getProductPriceValues(product, state)
      const invalidDiscount =
        pricing.show_offer_badge &&
        isInvalidDiscountPricing({
          sale_price: priceValues.salePrice,
          regular_price: priceValues.mrp,
          badge_type: pricing.offer_badge_type,
        })

      return {
        kind: "product",
        slotIndex,
        product,
        state,
        invalidDiscount,
        edited: hasFlyerEdits(state),
      }
    })
  }, [globalPricing, productGrid?.productCount, productGrid?.productIds, products, productStates])

  const itemCount = productRows.length
  const hasInvalidDiscountProducts = productRows.some((row) => row.kind === "product" && row.invalidDiscount)
  const globalDiscountNeedsMrp =
    globalPricing.show_offer_badge &&
    (globalPricing.offer_badge_type === "percentage" || globalPricing.offer_badge_type === "save") &&
    hasInvalidDiscountProducts

  function openLibraryForSlot(slotIndex: number | null) {
    setLibrarySlotIndex(slotIndex)
    setLibraryOpen(true)
  }

  // Remember an edited product's price / MRP / name / unit / image on store
  // inventory so the next flyer auto-fills it. Called on field blur (a commit
  // point) and reads the latest override straight from the store. Best-effort.
  function rememberProductToInventory(productId: string) {
    const product = products.find((item) => item.id === productId) ?? sampleProducts.find((item) => item.id === productId)
    if (!product) return
    const state = useEditorStore.getState().productStates.find((item) => item.productId === productId)
    syncFlyerProductToInventory(product, state)
  }

  function expandedRowOffset(step: -1 | 1) {
    if (expandedSlotIndex === null || productRows.length === 0) return
    const currentIndex = productRows.findIndex((row) => row.slotIndex === expandedSlotIndex)
    const nextIndex = Math.min(productRows.length - 1, Math.max(0, currentIndex + step))
    setExpandedSlotIndex(productRows[nextIndex]?.slotIndex ?? expandedSlotIndex)
  }

  return (
    <div data-editor-panel="products" data-testid="panel-products" className="grid gap-6 p-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <PanelAccentLabel icon={Package} testId="products-panel-title">Products</PanelAccentLabel>
          <h2 className="mt-1 text-lg font-bold">Flyer products</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Load a basket to populate the flyer, then tune the price tag style below.
          </p>
        </div>
        <Badge variant="outline" className="rounded-full bg-zinc-200/50 px-2.5 py-0.5 text-xs font-medium text-zinc-900 ring-1 ring-zinc-300 dark:bg-white/[0.08] dark:text-white dark:ring-white/10">{itemCount} items</Badge>
      </header>

      <ChooseFromBasketsButton />

      <section className="grid gap-3 rounded-xl border bg-card p-4">
        <PanelAccentLabel icon={ImageIcon} testId="product-images-title">Product Images</PanelAccentLabel>
        <LabeledSlider
          label="Image Scale (All Products)"
          min={50}
          max={150}
          step={5}
          suffix="%"
          testId="slider-global-image-scale"
          value={Math.round((productGrid?.imageScale ?? DEFAULT_PRODUCT_IMAGE_SCALE) * 100)}
          onPreview={(value) =>
            updateZonesPreview((z) => ({ ...z, productGrid: { ...z.productGrid, imageScale: value / 100 } }))
          }
          onChange={(value) =>
            updateZones((z) => ({ ...z, productGrid: { ...z.productGrid, imageScale: value / 100 } }))
          }
        />
        <p className="-mt-2 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          Resizes every product image at once. Each product&apos;s own Image Scale (in Edit Product) multiplies on top of this.
        </p>
        <ProductPositionControl
          value={productGrid?.product_image_position}
          onChange={(product_image_position) =>
            updateZones((z) => ({
              ...z,
              productGrid: { ...z.productGrid, product_image_position: clampProductImagePosition(product_image_position) },
            }))
          }
        />
      </section>

      <section className="grid gap-3 rounded-xl border bg-card p-4">
        <PanelAccentLabel icon={Tag} testId="product-price-tags-title">Price Tag Settings</PanelAccentLabel>
        <p className="text-xs text-muted-foreground -mt-1">
          Applies to every product on the flyer. Individual products can still be customized later.
        </p>

        <Toggle
          label="Show price"
          checked={Boolean(globalPricing.show_price)}
          onChange={(show_price) => applyGlobalPricing({ show_price })}
        />
        <Toggle
          label="Show MRP"
          checked={Boolean(globalPricing.show_mrp)}
          onChange={(show_mrp) => applyGlobalPricing({ show_mrp })}
        />
        <Toggle
          label="Show offer badge"
          checked={Boolean(globalPricing.show_offer_badge)}
          onChange={(show_offer_badge) => applyGlobalPricing({ show_offer_badge })}
        />

        <SegmentedToggle<OfferBadgeType>
          label="Badge type"
          value={globalPricing.offer_badge_type ?? "save"}
          options={[
            { label: "SAVE", value: "save" },
            { label: "% OFF", value: "percentage" },
            { label: "Buy 1 Get 1", value: "bogo" },
            { label: "None", value: "none" },
          ]}
          testIdPrefix="global-badge-type"
          onChange={(offer_badge_type) =>
            applyGlobalPricing({ offer_badge_type, show_offer_badge: offer_badge_type !== "none" })
          }
        />

        {globalDiscountNeedsMrp ? (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-xs font-medium text-amber-400 shadow-[inset_0_1px_0_rgba(245,158,11,0.1)]">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
            <span>
              {globalPricing.offer_badge_type === "percentage"
                ? "Some products need MRP higher than sale price to show % OFF."
                : "Some products need MRP higher than sale price to show SAVE."}
            </span>
          </div>
        ) : null}

        {globalPricing.offer_badge_type === "custom" || globalPricing.price_tag_style === "custom" ? (
          <Label className="grid gap-1 text-sm font-medium">
            Custom badge text
            <Input
              aria-label="Custom badge text"
              value={zones?.pricing_settings?.custom_offer_text ?? ""}
              maxLength={24}
              placeholder="OFFER"
              onChange={(event) => applyGlobalPricing({ custom_offer_text: event.target.value })}
            />
            <span className="text-[11px] font-normal text-muted-foreground">
              Shown on the offer badge.
            </span>
          </Label>
        ) : null}

        <SegmentedToggle<PriceTagStyle>
          label="Price tag style"
          value={globalPricing.price_tag_style ?? "clean"}
          options={[
            { label: "Clean", value: "clean" },
            { label: "MRP\n+\nSave", value: "mrp_sale_save" },
            { label: "Chevron", value: "modern_chevron" },
            { label: "Custom", value: "custom" },
            { label: "Minimal", value: "minimal" },
          ]}
          testIdPrefix="global-price-style"
          onChange={(price_tag_style) => applyGlobalPricing(price_tag_style === "custom" ? { price_tag_style, show_offer_badge: true } : { price_tag_style })}
        />

        <LabeledSlider
          label="Price size"
          min={-50}
          max={100}
          step={5}
          suffix="%"
          testId="slider-price-size"
          deferMs={100}
          value={globalPricing.price_badge_size ?? 0}
          resetTestId="reset-price-size"
          onReset={() => applyGlobalPricing({ price_badge_size: 0 })}
          onChange={(price_badge_size) => applyGlobalPricing({ price_badge_size })}
        />
        <LabeledSlider
          label="MRP size"
          min={-50}
          max={100}
          step={5}
          suffix="%"
          testId="slider-mrp-size"
          deferMs={100}
          value={globalPricing.mrp_badge_size ?? 0}
          resetTestId="reset-mrp-size"
          onReset={() => applyGlobalPricing({ mrp_badge_size: 0 })}
          onChange={(mrp_badge_size) => applyGlobalPricing({ mrp_badge_size })}
        />
        <LabeledSlider
          label="Badge size"
          min={-100}
          max={100}
          step={5}
          suffix="%"
          testId="slider-badge-size"
          deferMs={100}
          value={globalPricing.offer_badge_size ?? 0}
          resetTestId="reset-badge-size"
          onReset={() => applyGlobalPricing({ offer_badge_size: 0 })}
          onChange={(offer_badge_size) => applyGlobalPricing({ offer_badge_size })}
        />
        <PricePositionControl
          value={globalPricing.price_block_position}
          onChange={(price_block_position) => applyGlobalPricing({ price_block_position })}
          onReset={() => applyGlobalPricing({ price_block_position: undefined })}
        />
        <BadgePositionControl
          value={globalPricing.offer_badge_block_position}
          onChange={(offer_badge_block_position) => applyGlobalPricing({ offer_badge_block_position })}
          onReset={() => applyGlobalPricing({ offer_badge_block_position: undefined })}
        />
      </section>

      {productRows.length > 0 ? (
        <section className="grid gap-3 rounded-xl border bg-card p-4">
          <PanelAccentLabel icon={Package} testId="products-in-flyer-title">Products in this flyer</PanelAccentLabel>
          <p className="text-xs text-muted-foreground -mt-1">
            Edits apply only to this flyer, not your inventory.
          </p>
          <div className="grid gap-2">
            {productRows.map((row) => {
              const slotLabel = `Product ${row.slotIndex + 1}`

              if (row.kind === "empty") {
                return (
                  <button
                    key={`empty-${row.slotIndex}`}
                    type="button"
                    className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-white p-3 text-left transition-all hover:border-[#ED1648]/40 hover:bg-slate-50 hover:shadow-[0_2px_10px_-3px_rgba(237,22,72,0.1)] dark:border-white/10 dark:bg-white/[0.01] dark:hover:bg-white/[0.03]"
                    onClick={() => openLibraryForSlot(row.slotIndex)}
                  >
                    <span className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500">{slotLabel}</span>
                      <span className="block truncate text-[15px] font-semibold text-zinc-700 dark:text-zinc-300">Empty slot</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-[#ED1648]">
                      <Plus className="size-3.5" /> Add Product
                    </span>
                  </button>
                )
              }

              const { product, state } = row
              const isExpanded = expandedSlotIndex === row.slotIndex
              const displayName = state?.override?.name ?? product.name
              const saleOverrideExists = hasOverrideValue(state, "sale_price")
              const mrpOverrideExists = hasOverrideValue(state, "regular_price")
              const unitOverrideExists = hasOverrideValue(state, "unit")
              const displaySale = saleOverrideExists ? state?.override.sale_price : product.sale_price
              const displayMrp = mrpOverrideExists ? state?.override.regular_price : product.regular_price
              const displayUnit = unitOverrideExists ? state?.override.unit ?? "" : product.unit ?? ""
              const saleMissing = displaySale === null || displaySale === undefined || !Number.isFinite(Number(displaySale)) || Number(displaySale) <= 0

              return (
                <div
                  key={`${row.slotIndex}-${product.id}`}
                  data-testid={`product-editor-row-${row.slotIndex}`}
                  data-editing={isExpanded || undefined}
                  className={`overflow-hidden rounded-lg border bg-background transition ${
                    isExpanded ? "border-emerald-500 ring-2 ring-emerald-500/60" : ""
                  }`}
                >
                  <button
                    type="button"
                    className="grid w-full grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 p-2.5 text-left transition"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedSlotIndex(isExpanded ? null : row.slotIndex)}
                  >
                    <SafeProductImage
                      src={resolveProductImage(product, state)}
                      alt={displayName}
                      fallbackName={displayName}
                      className="size-10 rounded-lg border border-zinc-200 bg-zinc-100 object-contain p-1 shadow-sm dark:border-white/10 dark:bg-white/5"
                    />
                    <span className="min-w-0">
                      {/* The product number turns emerald (matching the row outline)
                          while this row is being edited, so the active product is
                          unmistakable at a glance. */}
                      <span className={`block text-xs font-bold ${isExpanded ? "text-emerald-600" : "text-muted-foreground"}`}>{slotLabel}</span>
                      <span className="block truncate text-sm font-semibold">{displayName}</span>
                      <span className="block text-xs text-muted-foreground">{saleMissing ? "Missing price" : formatInr(displaySale)}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      {row.invalidDiscount ? <Badge variant="outline" className="border-amber-300 bg-amber-50 text-[10px] text-amber-800">MRP invalid</Badge> : null}
                      {row.edited ? <Badge variant="outline" className="text-[10px]">Edited</Badge> : null}
                      {isExpanded ? <ChevronDown className="size-4 text-emerald-600" /> : <ChevronRight className="size-4 text-muted-foreground" />}
                    </span>
                  </button>

                  {isExpanded ? (
                    <div className="grid gap-4 border-t border-slate-200/80 bg-slate-50/80 p-4 shadow-[inset_0_2px_4px_rgba(15,23,42,0.04)] dark:border-white/[0.05] dark:bg-black/20">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold uppercase tracking-wide text-emerald-600">
                          Editing {slotLabel}
                        </div>
                        {/* Navigation pair: Previous = neutral (go back), Next =
                            emerald filled (forward/continue) — distinct colours that
                            stay in the editing accent family. */}
                        <div className="flex gap-1">
                          <Button type="button" size="sm" variant="ghost" className="h-6 rounded-md px-2 text-[10px] uppercase tracking-wider text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white" onClick={() => expandedRowOffset(-1)} disabled={row.slotIndex === 0}>
                            Prev
                          </Button>
                          <Button type="button" size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => expandedRowOffset(1)} disabled={row.slotIndex >= productRows.length - 1}>
                            Next
                          </Button>
                        </div>
                      </div>

                      <Label className="grid gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        Product name
                        <Input
                          aria-label="Product name"
                          placeholder="e.g. Fresh Tomato"
                          value={displayName}
                          onChange={(event) => updateProduct(product.id, { name: event.target.value })}
                          onBlur={() => rememberProductToInventory(product.id)}
                        />
                      </Label>
                      <div className="grid grid-cols-2 gap-3">
                        <Label className="grid content-start gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          Sale price
                          <span className="relative">
                            <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">₹</span>
                            <Input
                              aria-label="Sale price"
                              className="pl-6"
                              inputMode="decimal"
                              placeholder="45"
                              title="Price customers will pay"
                              value={editableNumberValue(displaySale)}
                              onChange={(event) => updateProduct(product.id, { sale_price: numberValue(event.target.value) })}
                              onBlur={() => rememberProductToInventory(product.id)}
                            />
                          </span>
                          <span className="text-[10px] font-normal text-muted-foreground">Price customers will pay</span>
                          {saleMissing ? <span className="text-[11px] font-medium text-amber-700">Sale price is required for export.</span> : null}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 justify-self-start px-2 text-[11px]"
                            onClick={() => updateProduct(product.id, { sale_price: product.sale_price })}
                          >
                            Use inventory price
                          </Button>
                        </Label>
                        <Label className="grid content-start gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          MRP
                          <span className="relative">
                            <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">₹</span>
                            <Input
                              aria-invalid={row.invalidDiscount || undefined}
                              aria-label="MRP"
                              className="pl-6"
                              inputMode="decimal"
                              placeholder="60"
                              title="Original printed price / regular price"
                              value={editableNumberValue(displayMrp)}
                              onChange={(event) => updateProduct(product.id, { regular_price: numberValue(event.target.value) })}
                              onBlur={() => rememberProductToInventory(product.id)}
                            />
                          </span>
                          <span className="text-[10px] font-normal text-muted-foreground">Printed/original price</span>
                          {row.invalidDiscount ? (
                            <span className="flex items-start gap-1 text-[11px] font-medium text-amber-700">
                              <AlertTriangle className="mt-0.5 size-3 shrink-0" />
                              <span>MRP should be higher than sale price to calculate discount.</span>
                            </span>
                          ) : null}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 justify-self-start px-2 text-[11px]"
                            onClick={() => updateProduct(product.id, { regular_price: product.regular_price ?? null })}
                          >
                            Use inventory MRP
                          </Button>
                        </Label>
                      </div>
                      <Label className="grid gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        Unit
                        <Input
                          aria-label="Unit"
                          placeholder="1 kg, 500 g, 1 L, pack"
                          title="Quantity shown under price"
                          value={displayUnit}
                          onChange={(event) => updateProduct(product.id, { unit: event.target.value })}
                          onBlur={() => rememberProductToInventory(product.id)}
                        />
                      </Label>
                      {/* Per-product offer badge: one-tap, mutually exclusive chips.
                          Replaces the old "Use global price style" toggle. Buy 1 Get 1
                          hides MRP/discount on the card automatically. */}
                      <div className="grid gap-2 rounded-lg border border-dashed bg-background p-2">
                        <div className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Offer badge</div>
                        <div className="flex flex-wrap gap-1.5">
                          {OFFER_BADGE_CHIPS.map((chip) => {
                            const active = activeProductBadge(state) === chip.value
                            return (
                              <button
                                key={chip.value}
                                type="button"
                                data-testid={`product-badge-chip-${product.id}-${chip.value}`}
                                aria-pressed={active}
                                onClick={() => selectProductBadge(product.id, chip.value)}
                                className={cn(
                                  "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                                  active
                                    ? "border-emerald-500 bg-emerald-500 text-white shadow-sm"
                                    : "border-border bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground"
                                )}
                              >
                                {chip.label}
                              </button>
                            )
                          })}
                        </div>
                        <p className="px-0.5 text-[11px] text-muted-foreground">
                          {activeProductBadge(state) === "bogo"
                            ? "Buy 1 Get 1 shows on its own — MRP & discount are hidden."
                            : "Pick this product's badge, or follow the flyer default."}
                        </p>
                      </div>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </section>
      ) : null}

      <Button type="button" onClick={() => openLibraryForSlot(null)} variant="ghost" className="h-14 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 text-[13px] font-bold tracking-wide text-slate-500 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.04)] transition-all hover:border-slate-400 hover:bg-white hover:text-slate-900 hover:shadow-md dark:border-white/10 dark:bg-white/[0.01] dark:text-zinc-400 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.02)] dark:hover:border-white/20 dark:hover:bg-white/[0.03] dark:hover:text-white">
        <Plus className="mr-1.5 size-4" /> Add Single Product
      </Button>

      <ProductLibraryModal open={libraryOpen} onOpenChange={setLibraryOpen} slotIndex={librarySlotIndex} />
    </div>
  )
}
