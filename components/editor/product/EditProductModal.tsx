"use client"

import { useEffect, useMemo, useState } from "react"

import { ProductCard } from "@/components/editor/canvas/ProductCard"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { resolveProductPricingSettings } from "@/lib/discount"
import { DEFAULT_PRODUCT_CARD_BACKGROUND, normalizeProductControls } from "@/lib/product-controls"
import type { FlyerZones, Lang, PricingSettings, Product, ProductState } from "@/lib/types"

type PricingStyle = NonNullable<ProductState["pricing_container_style"]>
type OfferBadgeType = NonNullable<ProductState["offer_badge_type"]>

interface EditProductModalProps {
  open: boolean
  product: Product | null
  state?: ProductState
  productGrid: FlyerZones["productGrid"]
  pricingSettings?: PricingSettings
  language: Lang
  onOpenChange: (open: boolean) => void
  onChange: (state: ProductState) => void
  onRemove: (productId: string) => void
}

function numberValue(value: string) {
  if (value.trim() === "") return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function sliderValue(value: number | readonly number[]) {
  return Array.isArray(value) ? value[0] ?? 0 : value
}

function valueLabel(value: number) {
  if (value === 0) return "Normal"
  return value > 0 ? `+${value}` : `${value}`
}

function LabeledSlider({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  suffix?: string
  onChange: (value: number) => void
}) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3 text-sm font-medium">
        <span>{label}</span>
        <span className="text-xs text-muted-foreground">{valueLabel(value)}{suffix}</span>
      </div>
      <Slider min={min} max={max} step={step} value={[value]} onValueChange={(next) => onChange(sliderValue(next))} />
    </div>
  )
}

export function EditProductModal({
  open,
  product,
  state,
  productGrid,
  pricingSettings,
  language,
  onOpenChange,
  onChange,
  onRemove,
}: EditProductModalProps) {
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false)

  const initialDraft = useMemo(() => {
    if (!product || !state) return null
    return normalizeProductControls(state, product)
  }, [product, state])
  const [draft, setDraft] = useState<ProductState | null>(initialDraft)

  useEffect(() => {
    setDraft(initialDraft)
  }, [initialDraft])

  if (!product || !draft) return null
  const activeProduct = product

  function commit(updater: (current: ProductState) => ProductState) {
    if (!draft) return
    const next = normalizeProductControls(updater(draft), activeProduct)
    setDraft(next)
    onChange(next)
  }

  function updateOverride(override: Partial<ProductState["override"]>) {
    commit((current) => ({ ...current, override: { ...current.override, ...override } }))
  }

  function commitPricing(updater: (current: ProductState) => ProductState) {
    commit((current) => ({ ...updater(current), use_global_pricing: false }))
  }

  const previewName = draft.override.name ?? activeProduct.name
  const previewSalePrice = draft.override.sale_price ?? activeProduct.sale_price
  const previewRegularPrice = draft.override.regular_price ?? activeProduct.regular_price
  const previewUnit = draft.override.unit ?? activeProduct.unit
  const previewImage = draft.override.image_url ?? draft.custom_image_url ?? activeProduct.image_url ?? null
  const previewImageScale = productGrid.imageScale * ((draft.image_scale ?? 100) / 100)
  const previewPricing = resolveProductPricingSettings(pricingSettings, draft)

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent data-testid="edit-product-modal" className="grid max-h-[90vh] w-[96vw] max-w-[1120px] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden p-0">
          <DialogHeader className="border-b p-4">
            <DialogTitle>Edit Product</DialogTitle>
          </DialogHeader>

          <div className="grid min-h-0 lg:grid-cols-[42%_58%]">
            <aside className="grid min-h-0 gap-4 overflow-y-auto border-b bg-slate-50 p-4 lg:border-b-0 lg:border-r">
              <div>
                <div className="text-sm font-bold">Live Preview</div>
                <div className="mt-3 mx-auto h-[320px] max-w-[240px]">
                  <ProductCard
                    id={activeProduct.id}
                    image_url={previewImage}
                    name={previewName}
                    sale_price={previewSalePrice}
                    regular_price={previewRegularPrice}
                    unit={previewUnit}
                    language={language}
                    badgeStyle={productGrid.priceBadgeStyle}
                    badgeColor={previewPricing.price_badge_color}
                    mrpBadgeColor={previewPricing.mrp_badge_color}
                    discountBadgeBg={previewPricing.offer_badge_color}
                    borderColor={productGrid.gridBorderColor}
                    cardBackground={draft.card_background_color ?? DEFAULT_PRODUCT_CARD_BACKGROUND}
                    cardTransparent={draft.card_transparent}
                    cardRadius={productGrid.cardRadius}
                    imageScale={previewImageScale}
                    imageOffsetX={draft.image_offset_x}
                    imageOffsetY={draft.image_offset_y}
                    priceBadgeSize={previewPricing.price_badge_size}
                    mrpBadgeSize={previewPricing.mrp_badge_size}
                    pricingContainerStyle={previewPricing.price_tag_style}
                    pricingContainerSize={draft.pricing_container_size}
                    offerBadgeType={previewPricing.offer_badge_type}
                    customOfferText={draft.custom_offer_text}
                    offerBadgeSize={previewPricing.offer_badge_size}
                    productNameFontSize={draft.product_name_font_size}
                    showPrice={Boolean(previewPricing.show_price)}
                    showMRP={Boolean(previewPricing.show_mrp)}
                    showDiscount={Boolean(previewPricing.show_offer_badge)}
                    showName={productGrid.showProductName}
                    isSelected={false}
                    onSelect={() => undefined}
                  />
                </div>
              </div>
            </aside>

            <section className="grid min-h-0 gap-4 overflow-y-auto p-4">
              <div className="grid gap-3 rounded-[8px] border p-3">
                <div className="text-sm font-bold">Product Info</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Label className="grid gap-1 text-sm">
                    Product name
                    <Input value={draft.override.name ?? activeProduct.name} onChange={(event) => updateOverride({ name: event.target.value })} />
                  </Label>
                  <Label className="grid gap-1 text-sm">
                    Unit
                    <Input value={draft.override.unit ?? activeProduct.unit ?? ""} onChange={(event) => updateOverride({ unit: event.target.value })} />
                  </Label>
                  <Label className="grid gap-1 text-sm">
                    Sale price
                    <Input type="number" value={draft.override.sale_price ?? activeProduct.sale_price} onChange={(event) => updateOverride({ sale_price: numberValue(event.target.value) })} />
                  </Label>
                  <Label className="grid gap-1 text-sm">
                    MRP
                    <Input type="number" value={draft.override.regular_price ?? activeProduct.regular_price ?? ""} onChange={(event) => updateOverride({ regular_price: numberValue(event.target.value) })} />
                  </Label>
                </div>
              </div>

              <div className="grid gap-3 rounded-[8px] border p-3">
                <div className="text-sm font-bold">Visibility</div>
                {[
                  ["show_price", "Show Price"],
                  ["show_mrp", "Show MRP"],
                  ["show_offer_badge", "Show Offer Badge"],
                ].map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between gap-3 text-sm font-medium">
                    {label}
                    <Switch checked={Boolean(draft[key as keyof ProductState])} onCheckedChange={(checked) => commitPricing((current) => ({ ...current, [key]: checked }))} />
                  </label>
                ))}
              </div>

              <div className="grid gap-3 rounded-[8px] border p-3">
                <div className="text-sm font-bold">Offer Badge</div>
                <Select value={draft.offer_badge_type ?? "save"} onValueChange={(value) => commitPricing((current) => ({ ...current, offer_badge_type: value as OfferBadgeType }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">Percentage</SelectItem>
                    <SelectItem value="save">SAVE</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
                {draft.offer_badge_type === "custom" ? (
                  <Label className="grid gap-1 text-sm">
                    Custom text
                    <Input value={draft.custom_offer_text ?? ""} onChange={(event) => commitPricing((current) => ({ ...current, custom_offer_text: event.target.value }))} />
                  </Label>
                ) : null}
                <LabeledSlider label="Offer badge size" min={-100} max={100} value={draft.offer_badge_size ?? 0} suffix="%" onChange={(offer_badge_size) => commitPricing((current) => ({ ...current, offer_badge_size }))} />
              </div>

              <div className="grid gap-3 rounded-[8px] border p-3">
                <div className="text-sm font-bold">Price Container</div>
                <Select value={draft.pricing_container_style ?? "mrp_sale_save"} onValueChange={(value) => commitPricing((current) => ({ ...current, pricing_container_style: value as PricingStyle }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="clean">Clean (Recommended)</SelectItem>
                    <SelectItem value="global">Use Template Default</SelectItem>
                    <SelectItem value="mrp_sale_save">MRP Sale Save</SelectItem>
                    <SelectItem value="classic_red">Classic Red</SelectItem>
                    <SelectItem value="pill">Rounded Pill</SelectItem>
                    <SelectItem value="box">Box</SelectItem>
                    <SelectItem value="minimal">Minimal</SelectItem>
                  </SelectContent>
                </Select>
                <LabeledSlider label="Price container size" min={-40} max={40} value={draft.pricing_container_size ?? 0} suffix="%" onChange={(pricing_container_size) => commitPricing((current) => ({ ...current, pricing_container_size }))} />
              </div>

              <div className="grid gap-3 rounded-[8px] border p-3">
                <div className="text-sm font-bold">Product Image</div>
                <LabeledSlider label="Image scale" min={50} max={150} value={draft.image_scale ?? 100} suffix="%" onChange={(image_scale) => commit((current) => ({ ...current, image_scale }))} />
                <LabeledSlider label="Image X" min={-50} max={50} value={draft.image_offset_x ?? 0} suffix="%" onChange={(image_offset_x) => commit((current) => ({ ...current, image_offset_x }))} />
                <LabeledSlider label="Image Y" min={-50} max={50} value={draft.image_offset_y ?? 0} suffix="%" onChange={(image_offset_y) => commit((current) => ({ ...current, image_offset_y }))} />
              </div>

              <div className="grid gap-3 rounded-[8px] border p-3">
                <div className="text-sm font-bold">Product Name</div>
                <LabeledSlider label="Product name font size" min={-100} max={100} value={draft.product_name_font_size ?? 0} suffix="%" onChange={(product_name_font_size) => commit((current) => ({ ...current, product_name_font_size }))} />
              </div>

              <div className="grid gap-3 rounded-[8px] border p-3">
                <div className="text-sm font-bold">Card Background</div>
                <Label className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-2 text-sm">
                  <input type="color" className="h-9 w-11 rounded-md border bg-transparent p-1" value={draft.card_background_color ?? DEFAULT_PRODUCT_CARD_BACKGROUND} onChange={(event) => commit((current) => ({ ...current, card_background_color: event.target.value }))} />
                  <Input value={draft.card_background_color ?? DEFAULT_PRODUCT_CARD_BACKGROUND} onChange={(event) => commit((current) => ({ ...current, card_background_color: event.target.value }))} className="font-mono text-xs uppercase" />
                </Label>
                <label className="flex items-center justify-between gap-3 text-sm font-medium">
                  Transparent card
                  <Switch checked={Boolean(draft.card_transparent)} onCheckedChange={(card_transparent) => commit((current) => ({ ...current, card_transparent }))} />
                </label>
                <Button type="button" variant="outline" onClick={() => commit((current) => ({ ...current, card_background_color: DEFAULT_PRODUCT_CARD_BACKGROUND, card_transparent: false }))}>
                  Reset background
                </Button>
              </div>

              <div className="grid gap-3 rounded-[8px] border border-[#ED1648]/25 bg-[#ED1648]/5 p-3">
                <div className="text-sm font-bold text-[#ED1648]">Danger Zone</div>
                <Button type="button" variant="destructive" onClick={() => setConfirmRemoveOpen(true)}>
                  Remove from Flyer
                </Button>
              </div>
            </section>
          </div>

          <footer className="flex justify-end gap-2 border-t p-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          </footer>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmRemoveOpen} onOpenChange={setConfirmRemoveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove product from flyer?</AlertDialogTitle>
            <AlertDialogDescription>
              This will only remove the product from the current flyer. It will not delete it from inventory.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-[#ED1648] hover:bg-[#d91442]"
              onClick={() => {
                onRemove(activeProduct.id)
                onOpenChange(false)
                setConfirmRemoveOpen(false)
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
