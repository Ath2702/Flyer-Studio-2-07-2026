"use client"

import { useMemo, useState } from "react"
import { Plus } from "lucide-react"

import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ChooseFromBasketsButton } from "@/components/editor/panels/ChooseFromBasketsButton"
import { ProductLibraryModal } from "@/components/editor/modals/ProductLibraryModal"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { sampleProducts } from "@/lib/sample-data"
import { useEditorStore } from "@/lib/editor-store"
import { normalizePricingSettings } from "@/lib/discount"
import type { OfferBadgeType, PriceTagStyle, PricingSettings } from "@/lib/types"

function numberValue(value: string) {
  if (value.trim() === "") return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

export function ProductsEditor() {
  const [libraryOpen, setLibraryOpen] = useState(false)
  const zones = useEditorStore((state) => state.zones)
  const productGrid = useEditorStore((state) => state.zones?.productGrid)
  const updateZones = useEditorStore((state) => state.updateZones)
  const products = useEditorStore((state) => (state.products.length ? state.products : sampleProducts))
  const productStates = useEditorStore((state) => state.productStates)
  const setProductStates = useEditorStore((state) => state.setProductStates)
  const updateProduct = useEditorStore((state) => state.updateProduct)

  const globalPricing = useMemo(
    () => normalizePricingSettings(zones?.pricing_settings, zones?.productGrid),
    [zones?.pricing_settings, zones?.productGrid]
  )

  // Global edits must win everywhere: besides writing the flyer-wide settings,
  // pull every card that drifted to a per-product override back to global, so
  // stale `use_global_pricing: false` states from older sessions can't keep
  // ignoring this panel. Re-customizing a single product via Edit Product
  // flips it back to an override afterwards.
  function applyGlobalPricing(patch: Partial<PricingSettings>) {
    updateZones((z) => ({ ...z, pricing_settings: { ...normalizePricingSettings(z.pricing_settings, z.productGrid), ...patch } }))
    if (productStates.some((state) => state.use_global_pricing === false)) {
      setProductStates(productStates.map((state) => (
        state.use_global_pricing === false ? { ...state, use_global_pricing: true } : state
      )))
    }
  }

  const flyerProducts = useMemo(() => {
    const productById = new Map(products.map((product) => [product.id, product]))
    sampleProducts.forEach((product) => {
      if (!productById.has(product.id)) productById.set(product.id, product)
    })
    const stateById = new Map(productStates.map((state) => [state.productId, state]))
    return (productGrid?.productIds ?? []).flatMap((productId) => {
      const product = productById.get(productId)
      const state = stateById.get(productId)
      if (!product || state?.removed_from_flyer || state?.hidden) return []
      return [{ product, state }]
    })
  }, [productGrid?.productIds, products, productStates])

  const itemCount = productGrid?.productIds.length || productGrid?.productCount || sampleProducts.length

  return (
    <div data-editor-panel="products" data-testid="panel-products" className="grid gap-4 p-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Products</div>
          <h2 className="mt-1 text-lg font-bold">Flyer products</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Load a basket to populate the flyer, then tune the price tag style below.
          </p>
        </div>
        <Badge variant="outline">{itemCount} items</Badge>
      </header>

      <ChooseFromBasketsButton />

      <section className="grid gap-3 rounded-xl border bg-card p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Product Images
        </div>
        <LabeledSlider
          label="Image Scale (All Products)"
          min={50}
          max={150}
          step={5}
          suffix="%"
          testId="slider-global-image-scale"
          value={Math.round((productGrid?.imageScale ?? 1) * 100)}
          onChange={(value) =>
            updateZones((z) => ({ ...z, productGrid: { ...z.productGrid, imageScale: value / 100 } }))
          }
        />
        <p className="text-xs text-muted-foreground -mt-1">
          Resizes every product image at once. Each product&apos;s own Image Scale (in Edit Product) multiplies on top of this.
        </p>
      </section>

      <section className="grid gap-3 rounded-xl border bg-card p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Price Tag Settings
        </div>
        <p className="text-xs text-muted-foreground -mt-1">
          Applies to every product on the flyer. Changing anything here also clears per-product price overrides.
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

        {globalPricing.offer_badge_type === "custom" ? (
          <Label className="grid gap-1 text-sm font-medium">
            Custom badge text
            <Input
              value={zones?.pricing_settings?.custom_offer_text ?? ""}
              maxLength={24}
              placeholder="e.g. FLAT 30% OFF"
              onChange={(event) => applyGlobalPricing({ custom_offer_text: event.target.value })}
            />
            <span className="text-[11px] font-normal text-muted-foreground">
              Shown on every product badge unless a product sets its own text.
            </span>
          </Label>
        ) : null}

        <SegmentedToggle<PriceTagStyle>
          label="Price tag style"
          value={globalPricing.price_tag_style ?? "clean"}
          options={[
            { label: "Clean", value: "clean" },
            { label: "MRP+Save", value: "mrp_sale_save" },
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
          value={globalPricing.price_badge_size ?? 0}
          onChange={(price_badge_size) => applyGlobalPricing({ price_badge_size })}
        />
        <LabeledSlider
          label="MRP size"
          min={-50}
          max={100}
          step={5}
          suffix="%"
          value={globalPricing.mrp_badge_size ?? 0}
          onChange={(mrp_badge_size) => applyGlobalPricing({ mrp_badge_size })}
        />
        <LabeledSlider
          label="Badge size"
          min={-100}
          max={100}
          step={5}
          suffix="%"
          value={globalPricing.offer_badge_size ?? 0}
          onChange={(offer_badge_size) => applyGlobalPricing({ offer_badge_size })}
        />
      </section>

      {flyerProducts.length > 0 ? (
        <section className="grid gap-3 rounded-xl border bg-card p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Products in this flyer
          </div>
          <p className="text-xs text-muted-foreground -mt-1">
            Edits apply only to this flyer, not your inventory.
          </p>
          <div className="grid gap-3">
            {flyerProducts.map(({ product, state }) => (
              <div key={product.id} className="grid gap-2 rounded-lg border bg-background p-3">
                <Label className="grid gap-1 text-xs font-semibold">
                  Product name
                  <Input
                    placeholder="e.g. Fresh Tomato"
                    value={state?.override?.name ?? product.name}
                    onChange={(event) => updateProduct(product.id, { name: event.target.value })}
                  />
                </Label>
                <div className="grid grid-cols-2 gap-2">
                  <Label className="grid content-start gap-1 text-xs font-semibold">
                    Sale price
                    <Input
                      type="number"
                      min={0}
                      placeholder="45"
                      title="Price customers will pay"
                      value={state?.override?.sale_price ?? (product.sale_price || "")}
                      onChange={(event) => updateProduct(product.id, { sale_price: numberValue(event.target.value) })}
                    />
                    <span className="text-[10px] font-normal text-muted-foreground">Price customers will pay</span>
                  </Label>
                  <Label className="grid content-start gap-1 text-xs font-semibold">
                    MRP
                    <Input
                      type="number"
                      min={0}
                      placeholder="60"
                      title="Original printed price / regular price"
                      value={state?.override?.regular_price ?? (product.regular_price ?? "")}
                      onChange={(event) => updateProduct(product.id, { regular_price: numberValue(event.target.value) ?? null })}
                    />
                    <span className="text-[10px] font-normal text-muted-foreground">Printed/original price</span>
                  </Label>
                </div>
                <Label className="grid gap-1 text-xs font-semibold">
                  Unit
                  <Input
                    placeholder="1 kg, 500 g, 1 L, pack"
                    title="Quantity shown under price"
                    value={state?.override?.unit ?? product.unit ?? ""}
                    onChange={(event) => updateProduct(product.id, { unit: event.target.value })}
                  />
                </Label>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <Button type="button" onClick={() => setLibraryOpen(true)} variant="outline">
        <Plus /> Add Single Product
      </Button>

      <ProductLibraryModal open={libraryOpen} onOpenChange={setLibraryOpen} />
    </div>
  )
}
