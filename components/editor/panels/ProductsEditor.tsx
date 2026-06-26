"use client"

import { useMemo, useState } from "react"
import { AlertTriangle, ChevronDown, ChevronRight, ImageIcon, Package, Plus, Tag } from "lucide-react"

import { SafeProductImage } from "@/components/common/SafeProductImage"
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
import { resolveProductImage } from "@/lib/resolve-product-image"
import { sampleProducts } from "@/lib/sample-data"
import type { OfferBadgeType, PriceTagStyle, PricingSettings, Product, ProductState } from "@/lib/types"

// Quick-fill presets for the custom offer badge — covers the common Indian
// supermarket offers (BOGO / combo / free gift) without re-typing. These set the
// existing `custom` badge text; no new badge type or rendering logic.
const OFFER_TEXT_PRESETS = ["BUY 1 GET 1", "BUY 2 GET 1", "COMBO OFFER", "FREE GIFT"] as const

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
    const slotIds = [...(productGrid?.productIds ?? [])]
    const slotCount = Math.max(productGrid?.productCount ?? 0, slotIds.length)
    while (slotIds.length < slotCount) slotIds.push("")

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

  const itemCount = productGrid?.productIds.length || productGrid?.productCount || sampleProducts.length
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
    <div data-editor-panel="products" data-testid="panel-products" className="grid gap-4 p-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <PanelAccentLabel icon={Package} testId="products-panel-title">Products</PanelAccentLabel>
          <h2 className="mt-1 text-lg font-bold">Flyer products</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Load a basket to populate the flyer, then tune the price tag style below.
          </p>
        </div>
        <Badge variant="outline">{itemCount} items</Badge>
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
        <p className="text-xs text-muted-foreground -mt-1">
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
            { label: "Custom", value: "custom" },
            { label: "None", value: "none" },
          ]}
          testIdPrefix="global-badge-type"
          onChange={(offer_badge_type) =>
            applyGlobalPricing({ offer_badge_type, show_offer_badge: offer_badge_type !== "none" })
          }
        />

        {globalDiscountNeedsMrp ? (
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs font-medium text-amber-900">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            <span>
              {globalPricing.offer_badge_type === "percentage"
                ? "Some products need MRP higher than sale price to show % OFF."
                : "Some products need MRP higher than sale price to show SAVE."}
            </span>
          </div>
        ) : null}

        {globalPricing.offer_badge_type === "custom" ? (
          <Label className="grid gap-1 text-sm font-medium">
            Custom badge text
            <Input
              value={zones?.pricing_settings?.custom_offer_text ?? ""}
              maxLength={24}
              placeholder="OFFER"
              onChange={(event) => applyGlobalPricing({ custom_offer_text: event.target.value })}
            />
            <span className="text-[11px] font-normal text-muted-foreground">
              Shown on the offer badge. Example: BUY 1 GET 1
            </span>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {OFFER_TEXT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  data-testid={`offer-preset-${preset.toLowerCase().replace(/\s+/g, "-")}`}
                  className="rounded-full border border-[#ED1648]/40 bg-[#ED1648]/5 px-2.5 py-1 text-[11px] font-semibold text-[#ED1648] transition hover:bg-[#ED1648]/10"
                  onClick={() => applyGlobalPricing({ custom_offer_text: preset })}
                >
                  {preset}
                </button>
              ))}
            </div>
          </Label>
        ) : null}

        <SegmentedToggle<PriceTagStyle>
          label="Price tag style"
          value={globalPricing.price_tag_style ?? "clean"}
          options={[
            { label: "Clean", value: "clean" },
            { label: "MRP\n+\nSave", value: "mrp_sale_save" },
            { label: "Chevron", value: "modern_chevron" },
            { label: "Classic Red", value: "classic_red" },
            { label: "Minimal", value: "minimal" },
          ]}
          testIdPrefix="global-price-style"
          onChange={(price_tag_style) => applyGlobalPricing({ price_tag_style })}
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
                    className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-lg border border-dashed bg-background p-2 text-left transition hover:border-[#ED1648]/60 hover:bg-muted/30"
                    onClick={() => openLibraryForSlot(row.slotIndex)}
                  >
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-muted-foreground">{slotLabel}</span>
                      <span className="block truncate text-sm font-semibold">Empty slot</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#ED1648]">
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
                    className="grid w-full grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-2 p-2 text-left transition hover:bg-muted/35"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedSlotIndex(isExpanded ? null : row.slotIndex)}
                  >
                    <SafeProductImage
                      src={resolveProductImage(product, state)}
                      alt={displayName}
                      fallbackName={displayName}
                      className="size-9 rounded-md border bg-white object-contain p-0.5"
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
                    <div className="grid gap-3 border-t bg-muted/15 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold uppercase tracking-wide text-emerald-600">
                          Editing {slotLabel}
                        </div>
                        {/* Navigation pair: Previous = neutral (go back), Next =
                            emerald filled (forward/continue) — distinct colours that
                            stay in the editing accent family. */}
                        <div className="flex gap-1">
                          <Button type="button" size="sm" variant="outline" onClick={() => expandedRowOffset(-1)} disabled={row.slotIndex === 0}>
                            Previous
                          </Button>
                          <Button type="button" size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => expandedRowOffset(1)} disabled={row.slotIndex >= productRows.length - 1}>
                            Next
                          </Button>
                        </div>
                      </div>

                      <Label className="grid gap-1 text-xs font-semibold">
                        Product name
                        <Input
                          aria-label="Product name"
                          placeholder="e.g. Fresh Tomato"
                          value={displayName}
                          onChange={(event) => updateProduct(product.id, { name: event.target.value })}
                          onBlur={() => rememberProductToInventory(product.id)}
                        />
                      </Label>
                      <div className="grid grid-cols-2 gap-2">
                        <Label className="grid content-start gap-1 text-xs font-semibold">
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
                        <Label className="grid content-start gap-1 text-xs font-semibold">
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
                      <Label className="grid gap-1 text-xs font-semibold">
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
                      <div className="grid gap-2 rounded-lg border border-dashed bg-background p-2">
                        <Toggle
                          label="Use global price style"
                          checked={state?.use_global_pricing !== false}
                          onChange={(checked) => setUseGlobalPricing(product.id, checked)}
                        />
                        <p className="-mt-1 px-1 text-[11px] text-muted-foreground">
                          Follow the flyer-wide price tag settings.
                        </p>
                        {state?.use_global_pricing === false ? (
                          <div className="grid gap-2 rounded-lg bg-muted/20 p-2">
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                              <Toggle
                                label="Product show price"
                                checked={Boolean(state.show_price ?? globalPricing.show_price)}
                                onChange={(show_price) => updateProductPricing(product.id, { show_price })}
                              />
                              <Toggle
                                label="Product show MRP"
                                checked={Boolean(state.show_mrp ?? globalPricing.show_mrp)}
                                onChange={(show_mrp) => updateProductPricing(product.id, { show_mrp })}
                              />
                              <Toggle
                                label="Product show offer badge"
                                checked={Boolean(state.show_offer_badge ?? globalPricing.show_offer_badge)}
                                onChange={(show_offer_badge) => updateProductPricing(product.id, { show_offer_badge })}
                              />
                            </div>
                            <SegmentedToggle<OfferBadgeType>
                              label="Product badge type"
                              value={state.offer_badge_type ?? globalPricing.offer_badge_type ?? "save"}
                              options={[
                                { label: "SAVE", value: "save" },
                                { label: "% OFF", value: "percentage" },
                                { label: "Custom", value: "custom" },
                                { label: "None", value: "none" },
                              ]}
                              testIdPrefix="product-row-badge-type"
                              onChange={(offer_badge_type) =>
                                updateProductPricing(product.id, {
                                  offer_badge_type,
                                  show_offer_badge: offer_badge_type !== "none",
                                })
                              }
                            />
                            {(state.offer_badge_type ?? globalPricing.offer_badge_type) === "custom" ? (
                              <Label className="grid gap-1 text-xs font-semibold">
                                Custom offer text
                                <Input
                                  value={state.custom_offer_text ?? ""}
                                  maxLength={24}
                                  placeholder="OFFER"
                                  onChange={(event) => updateProductPricing(product.id, { custom_offer_text: event.target.value })}
                                />
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {OFFER_TEXT_PRESETS.map((preset) => (
                                    <button
                                      key={preset}
                                      type="button"
                                      className="rounded-full border border-[#ED1648]/40 bg-[#ED1648]/5 px-2 py-0.5 text-[10px] font-semibold text-[#ED1648] transition hover:bg-[#ED1648]/10"
                                      onClick={() => updateProductPricing(product.id, { custom_offer_text: preset })}
                                    >
                                      {preset}
                                    </button>
                                  ))}
                                </div>
                              </Label>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </section>
      ) : null}

      <Button type="button" onClick={() => openLibraryForSlot(null)} variant="outline">
        <Plus /> Add Single Product
      </Button>

      <ProductLibraryModal open={libraryOpen} onOpenChange={setLibraryOpen} slotIndex={librarySlotIndex} />
    </div>
  )
}
