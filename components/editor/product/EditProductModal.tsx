"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { ImagePlus, Loader2, RefreshCw, Upload } from "lucide-react"
import dynamic from "next/dynamic"

import { ProductCard } from "@/components/editor/canvas/ProductCard"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"
import { useRafColorPreview } from "@/components/editor/controls/useRafColorPreview"
import { toast } from "sonner"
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
import { getProductPriceValues, normalizePricingSettings, resolveProductPricingSettings } from "@/lib/discount"
import { useAccountAccess } from "@/lib/billing/account-access"
import { makeDefaultProductState } from "@/lib/flyer"
import { saveLocalImage } from "@/lib/image-storage"
import { applyProductImageOverride, resetProductImageOverride } from "@/lib/normalize-product-state"
import { resolveProductCardBackground } from "@/lib/product-card-background"
import { resolveProductImage } from "@/lib/resolve-product-image"
import { DEFAULT_PRODUCT_CARD_BACKGROUND, DEFAULT_PRODUCT_IMAGE_SCALE, normalizeProductControls } from "@/lib/product-controls"
import { syncFlyerProductToInventory } from "@/lib/inventory-sync"
import type { ProductPick } from "@/lib/image-bank-api"
import type { FlyerZones, Lang, PricingSettings, Product, ProductState } from "@/lib/types"

const ProductLookupDialog = dynamic(() => import("@/components/product-lookup/ProductLookupDialog").then((mod) => mod.ProductLookupDialog), { ssr: false })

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

function valueLabel(value: number, suffix = "") {
  if (value === 0) return "Normal"
  return value > 0 ? `+${value}${suffix}` : `${value}${suffix}`
}

function LabeledSlider({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  ticks,
  helper,
  absolute = false,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  suffix?: string
  ticks?: [string, string, string]
  helper?: string
  absolute?: boolean
  onChange: (value: number) => void
}) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between gap-2 whitespace-nowrap text-sm font-semibold text-foreground">
        <span>{label}</span>
        <span className="font-mono text-xs font-semibold text-[#00AEEF] dark:text-blue-400">
          {absolute ? `${value}${suffix}` : valueLabel(value, suffix)}
        </span>
      </div>
      <Slider min={min} max={max} step={step} value={[value]} onValueChange={(next) => onChange(sliderValue(next))} />
      {ticks ? (
        <div className="flex justify-between text-[10px] font-medium text-muted-foreground">
          <span>{ticks[0]}</span>
          <span>{ticks[1]}</span>
          <span>{ticks[2]}</span>
        </div>
      ) : null}
      {helper ? <p className="text-xs text-muted-foreground">{helper}</p> : null}
    </div>
  )
}

const SECTION_TONES = {
  default: "border bg-card",
  warm: "border-amber-100 border bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-900/20",
  tint: "border-emerald-100 border bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-900/20",
  danger: "border border-[#ED1648]/25 bg-[#ED1648]/5 dark:border-[#ED1648]/40 dark:bg-[#ED1648]/10",
} as const

function Section({
  title,
  tone = "default",
  children,
}: {
  title: string
  tone?: keyof typeof SECTION_TONES
  children: React.ReactNode
}) {
  return (
    <div className={`grid gap-3 rounded-2xl p-4 md:p-5 ${SECTION_TONES[tone]}`}>
      <h3 className={tone === "danger" ? "text-sm font-bold text-[#ED1648] dark:text-rose-500" : "text-sm font-bold text-foreground"}>
        {title}
      </h3>
      {children}
    </div>
  )
}

const PRODUCT_NAME_MAX = 100

const PRICE_STYLE_LABELS: Record<string, string> = {
  global: "Use Global Default",
  clean: "Clean",
  mrp_sale_save: "MRP + Save",
  modern_chevron: "Modern Chevron",
  custom: "Custom",
  minimal: "Minimal",
  pill: "Pill",
  box: "Box",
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
  const [lookupOpen, setLookupOpen] = useState(false)
  const [replaceLookupOpen, setReplaceLookupOpen] = useState(false)
  const [isRemovingBg, setIsRemovingBg] = useState(false)
  const [bgProgress, setBgProgress] = useState<number | null>(null)
  const [isProcessingUpload, setIsProcessingUpload] = useState(false)
  const uploadInputRef = useRef<HTMLInputElement>(null)
  const { access } = useAccountAccess()

  const initialDraft = useMemo(() => {
    if (!product || !state) return null
    return normalizeProductControls(state, product)
  }, [product, state])
  const [draft, setDraft] = useState<ProductState | null>(initialDraft)

  useEffect(() => {
    if (open) setDraft(initialDraft)
  }, [initialDraft, open])

  const { schedulePreview: scheduleCardBackgroundPreview, cancelPreview: cancelCardBackgroundPreview } = useRafColorPreview(
    (value) => {
      setDraft((current) => (
        current && product
          ? normalizeProductControls({
              ...current,
              card_background_color: value,
              card_background_color_override: true,
            }, product)
          : current
      ))
    },
    !product || !draft
  )

  if (!product || !draft) return null
  const activeProduct = product
  const activeDraft = draft

  // Edits stay in the local draft until the shopkeeper presses Save Changes,
  // so Cancel always leaves the flyer untouched.
  function ensureCanEditProducts(message = "Please upgrade your plan to edit products") {
    if (!access || access.canUseEditor) return true
    toast.error(message)
    return false
  }

  function commit(updater: (current: ProductState) => ProductState) {
    if (!ensureCanEditProducts()) return
    setDraft((current) => (current ? normalizeProductControls(updater(current), activeProduct) : current))
  }

  function commitCardBackground(value: string) {
    cancelCardBackgroundPreview()
    commit((current) => ({
      ...current,
      card_background_color: value,
      card_background_color_override: true,
    }))
  }

  function commitImage(updater: (current: ProductState) => ProductState) {
    if (!ensureCanEditProducts("Please upgrade your plan to edit products")) return
    const nextState = normalizeProductControls(updater(activeDraft), activeProduct)
    setDraft(nextState)
    onChange(nextState)
  }

  function replaceProductFromPick(pick: ProductPick) {
    commit((current) => {
      const withImage = applyProductImageOverride(current, pick.image_url)
      return {
        ...withImage,
        image_bank_id: pick.id,
        override: {
          ...withImage.override,
          name: pick.display_name,
          sale_price: pick.price ?? current.override.sale_price,
          regular_price: pick.mrp ?? current.override.regular_price,
        },
      }
    })
  }

  function updateOverride(override: Partial<ProductState["override"]>) {
    commit((current) => ({ ...current, override: { ...current.override, ...override } }))
  }

  // Any badge/price-style tweak makes this product use its own settings.
  function commitPricing(updater: (current: ProductState) => ProductState) {
    commit((current) => ({ ...updater(current), use_global_pricing: false }))
  }

  const globalPricing = normalizePricingSettings(pricingSettings)
  const usesGlobalPricing = activeDraft.use_global_pricing !== false

  function setUseGlobalPricing(useGlobal: boolean) {
    if (useGlobal) {
      commit((current) => ({ ...current, use_global_pricing: true }))
      return
    }
    // Seed the per-product switches from the current global values so the
    // card does not visually jump when switching to overrides.
    commit((current) => ({
      ...current,
      use_global_pricing: false,
      show_price: globalPricing.show_price,
      show_mrp: globalPricing.show_mrp,
      show_offer_badge: globalPricing.show_offer_badge,
      offer_badge_type: current.offer_badge_type ?? globalPricing.offer_badge_type,
    }))
  }

  function resetProductEdits() {
    const base = makeDefaultProductState(activeProduct.id, activeDraft.slot_index ?? activeDraft.positionIndex ?? 0)
    setDraft(normalizeProductControls({ ...base, layout: activeDraft.layout ?? null }, activeProduct))
  }

  function saveAndClose() {
    if (!ensureCanEditProducts()) return
    const nextState = normalizeProductControls(activeDraft, activeProduct)
    onChange(nextState)
    // Remember the edited price / MRP / name / unit / image on store inventory so
    // the shopkeeper never has to re-type them on the next flyer. Best-effort.
    syncFlyerProductToInventory(activeProduct, nextState)
    onOpenChange(false)
  }

  function cancelAndClose() {
    setDraft(initialDraft)
    onOpenChange(false)
  }

  async function handleUpload(files: FileList | null) {
    const file = files?.[0]
    if (!file || !file.type.startsWith("image/")) return
    
    setIsProcessingUpload(true)
    try {
      const dataUrl = await saveLocalImage(file, "editor-upload", false)
      commitImage((current) => applyProductImageOverride(current, dataUrl))
    } catch {
      toast.error("Failed to upload image")
    } finally {
      setIsProcessingUpload(false)
    }
  }

  async function handleRemoveBackground() {
    const currentImageUrl = activeDraft.override?.custom_image_url || activeDraft.custom_image_url
    if (!currentImageUrl) return

    setIsRemovingBg(true)
    setBgProgress(0)

    const interval = setInterval(() => {
      setBgProgress((prev) => {
        if (prev === null) return 0
        if (prev < 10) return 10
        if (prev < 25) return 25
        if (prev < 50) return 50
        if (prev < 80) return 80
        return 80 // Hold at 80 until actual completion
      })
    }, 800)

    try {
      const response = await fetch(currentImageUrl)
      const blob = await response.blob()
      const file = new File([blob], "image.png", { type: blob.type })
      
      const dataUrl = await saveLocalImage(file, "editor-upload", true)
      
      setBgProgress(100)
      commitImage((current) => applyProductImageOverride(current, dataUrl))
    } catch (err) {
      console.error("Background Removal Error:", err)
      toast.error("Failed to remove background")
    } finally {
      clearInterval(interval)
      setTimeout(() => {
        setIsRemovingBg(false)
        setBgProgress(null)
      }, 400)
    }
  }

  const previewName = activeDraft.override.name ?? activeProduct.name
  const previewImage = resolveProductImage(activeProduct, activeDraft)
  const previewImageScale = (productGrid.imageScale ?? DEFAULT_PRODUCT_IMAGE_SCALE) * ((activeDraft.image_scale ?? 100) / 100)
  const previewPricing = resolveProductPricingSettings(pricingSettings, activeDraft)
  const priceValues = getProductPriceValues(activeProduct, activeDraft)
  const resolvedCardBackground = resolveProductCardBackground({
    productOverrideBackground: activeDraft.card_background_color,
    productOverrideEnabled: activeDraft.card_background_color_override,
    globalCardBackground: productGrid.globalCardBackground,
    templateCardBackground: productGrid.cardBackground,
    fallback: DEFAULT_PRODUCT_CARD_BACKGROUND,
  })
  const cardBackgroundInputValue = activeDraft.card_background_color_override
    ? activeDraft.card_background_color ?? DEFAULT_PRODUCT_CARD_BACKGROUND
    : resolvedCardBackground
  const productNameLength = previewName?.length ?? 0
  const currentImageScale = activeDraft.image_scale ?? 100
  const badgeType = (activeDraft.offer_badge_type ?? "save") as OfferBadgeType
  const needsMrpHint = !priceValues.hasValidMrp && previewPricing.show_offer_badge && badgeType !== "custom" && badgeType !== "none" && badgeType !== "bogo"

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : cancelAndClose())}>
        <DialogContent
          data-testid="edit-product-dialog"
          className="grid max-h-[90vh] w-[min(1120px,96vw)] max-w-none grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden bg-background p-0 shadow-xl sm:max-w-none"
        >
          <DialogHeader className="border-b px-6 py-4">
            <DialogTitle className="text-lg font-bold text-foreground">Edit Product</DialogTitle>
          </DialogHeader>

          <div className="grid min-h-0 overflow-x-hidden overflow-y-auto md:grid-cols-[340px_minmax(0,1fr)] md:gap-6 md:overflow-hidden">
            <aside className="flex min-h-0 min-w-0 flex-col gap-4 border-b p-5 md:overflow-y-auto md:border-b-0">
              <div className="rounded-2xl border border-[#00AEEF]/25 bg-[#00AEEF]/[0.04] p-4 dark:border-blue-500/30 dark:bg-blue-500/[0.05]">
                <div className="text-center text-sm font-bold text-foreground">Live Preview</div>
                <div className="mx-auto mt-3 h-[280px] w-[230px] rounded-xl border-2 border-dashed border-[#ED1648]/30 bg-white p-2 dark:border-rose-500/30 dark:bg-zinc-950">
                  <ProductCard
                    id={activeProduct.id}
                    image_url={previewImage}
                    name={previewName}
                    sale_price={priceValues.salePrice}
                    regular_price={priceValues.mrp || null}
                    unit={priceValues.unit || null}
                    language={language}
                    badgeStyle={productGrid.priceBadgeStyle}
                    badgeColor={previewPricing.price_badge_color}
                    mrpBadgeColor={previewPricing.mrp_badge_color}
                    discountBadgeBg={previewPricing.offer_badge_color}
                    borderColor={productGrid.gridBorderColor}
                    cardBackground={resolvedCardBackground}
                    productNameBackground={productGrid.productNameBackground}
                    productNameTextColor={productGrid.productNameTextColor ?? "#111827"}
                    cardTransparent={activeDraft.card_transparent}
                    cardRadius={productGrid.cardRadius}
                    imageScale={previewImageScale || 1}
                    imageOffsetX={activeDraft.image_offset_x}
                    imageOffsetY={activeDraft.image_offset_y}
                    priceBadgeSize={previewPricing.price_badge_size}
                    mrpBadgeSize={previewPricing.mrp_badge_size}
                    pricingContainerStyle={previewPricing.price_tag_style}
                    pricingContainerSize={activeDraft.use_global_pricing === false ? activeDraft.pricing_container_size : 0}
                    offerBadgeType={previewPricing.offer_badge_type}
                    customOfferText={previewPricing.custom_offer_text}
                    offerBadgeSize={previewPricing.offer_badge_size}
                    priceBlockPosition={previewPricing.price_block_position}
                    offerBadgeBlockPosition={previewPricing.offer_badge_block_position}
                    productNameFontSize={activeDraft.product_name_font_size}
                    showPrice={Boolean(previewPricing.show_price)}
                    showMRP={Boolean(previewPricing.show_mrp)}
                    showDiscount={Boolean(previewPricing.show_offer_badge)}
                    showName={productGrid.showProductName}
                    isSelected={false}
                    onSelect={() => undefined}
                  />
                </div>
                <p className="mt-2 text-center text-[11px] text-muted-foreground">✨ Updates in real-time</p>
                {needsMrpHint ? (
                  <p className="mt-1 text-center text-[11px] font-medium text-amber-700">
                    Add MRP to calculate SAVE/% OFF.
                  </p>
                ) : null}
              </div>

              <div className="rounded-2xl border bg-card p-4">
                <LabeledSlider
                  label="Image Scale"
                  min={50}
                  max={150}
                  step={5}
                  suffix="%"
                  absolute
                  ticks={["50%", "100%", "150%"]}
                  value={currentImageScale}
                  onChange={(image_scale) => commit((current) => ({ ...current, image_scale }))}
                />
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <Button type="button" variant="outline" size="sm" className="flex-1" onClick={() => setLookupOpen(true)}>
                  <ImagePlus /> Change Image
                </Button>
                <Button type="button" variant="outline" size="sm" className="flex-1" onClick={() => setReplaceLookupOpen(true)}>
                  <RefreshCw /> Replace Product
                </Button>
                <Button type="button" variant="outline" size="sm" className="flex-1 sm:col-span-2" onClick={() => uploadInputRef.current?.click()} disabled={isProcessingUpload}>
                  <Upload /> Upload
                </Button>
                <input
                  ref={uploadInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => {
                    void handleUpload(event.target.files)
                    event.target.value = ""
                  }}
                />
              </div>
              {(activeDraft.override?.custom_image_url || activeDraft.custom_image_url) ? (
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm" 
                  onClick={() => void handleRemoveBackground()} 
                  disabled={isRemovingBg}
                >
                  {isRemovingBg ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {bgProgress !== null ? `Removing Background (${bgProgress}%)...` : "Removing Background..."}
                    </>
                  ) : "Remove Background"}
                </Button>
              ) : null}
              <Button type="button" variant="ghost" size="sm" onClick={() => commitImage(resetProductImageOverride)}>
                Reset to inventory image
              </Button>

              <Label className="grid gap-1 text-xs font-semibold">
                <span className="flex items-center justify-between">
                  Product Name
                  <span className="text-[11px] font-normal text-muted-foreground">{productNameLength}/{PRODUCT_NAME_MAX}</span>
                </span>
                <Input
                  aria-label="Product Name"
                  value={previewName ?? ""}
                  maxLength={PRODUCT_NAME_MAX}
                  onChange={(event) => updateOverride({ name: event.target.value })}
                />
              </Label>

              <div className="grid grid-cols-2 gap-3">
                <Label className="grid content-start gap-1 text-xs font-semibold">
                  Sale Price
                  <Input
                    type="number"
                    min={0}
                    placeholder="0"
                    aria-label="Sale Price - price customer pays"
                    value={activeDraft.override.sale_price ?? (activeProduct.sale_price || "")}
                    onChange={(event) => updateOverride({ sale_price: numberValue(event.target.value) })}
                  />
                  <span className="text-[10px] font-normal text-muted-foreground">Price customer pays</span>
                </Label>
                <Label className="grid content-start gap-1 text-xs font-semibold">
                  MRP
                  <Input
                    type="number"
                    min={0}
                    placeholder="0"
                    aria-label="MRP - original printed/regular price"
                    value={activeDraft.override.regular_price ?? (activeProduct.regular_price ?? "")}
                    onChange={(event) => updateOverride({ regular_price: numberValue(event.target.value) })}
                  />
                  <span className="text-[10px] font-normal text-muted-foreground">Original printed/regular price</span>
                </Label>
              </div>

              <Label className="grid gap-1 text-xs font-semibold">
                Unit
                <Input
                  aria-label="Unit - e.g. 1 kg, 500 g, 1 L"
                  placeholder="1 kg, 500 g, 1 L, pack"
                  value={activeDraft.override.unit ?? activeProduct.unit ?? ""}
                  onChange={(event) => updateOverride({ unit: event.target.value })}
                />
                <span className="text-[10px] font-normal text-muted-foreground">Example: 1 kg, 500 g, 1 L, pack</span>
              </Label>
            </aside>

            <section className="flex min-h-0 min-w-0 flex-col gap-3 overflow-x-hidden p-4 md:overflow-y-auto md:pr-3">
              <Section title="Visibility Settings">
                <Toggle
                  label="Use flyer price settings"
                  description="Turn off to customize only this product."
                  checked={usesGlobalPricing}
                  onChange={setUseGlobalPricing}
                />
                {usesGlobalPricing ? null : (
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Toggle
                      label="Show Price"
                      checked={Boolean(activeDraft.show_price ?? true)}
                      onChange={(show_price) => commitPricing((current) => ({ ...current, show_price }))}
                    />
                    <Toggle
                      label="Show MRP"
                      checked={Boolean(activeDraft.show_mrp ?? true)}
                      onChange={(show_mrp) => commitPricing((current) => ({ ...current, show_mrp }))}
                    />
                    <Toggle
                      label="Show Offer Badge"
                      checked={Boolean(activeDraft.show_offer_badge ?? true)}
                      onChange={(show_offer_badge) => commitPricing((current) => ({ ...current, show_offer_badge }))}
                    />
                  </div>
                )}
                <p className="text-[11px] text-muted-foreground">
                  Overrides apply only to this product. Other cards keep the flyer settings.
                </p>
              </Section>

              <Section title="Offer Badge Settings">
                <SegmentedToggle<OfferBadgeType>
                  label="Badge type"
                  value={badgeType}
                  options={[
                    { label: "SAVE", value: "save" },
                    { label: "% OFF", value: "percentage" },
                    { label: "Buy 1 Get 1", value: "bogo" },
                    { label: "None", value: "none" },
                  ]}
                  testIdPrefix="product-badge-type"
                  onChange={(offer_badge_type) =>
                    commitPricing((current) => ({
                      ...current,
                      offer_badge_type,
                      show_offer_badge: offer_badge_type !== "none",
                    }))
                  }
                />
                {badgeType === "custom" || activeDraft.pricing_container_style === "custom" ? (
                  <Label className="grid gap-1 text-sm font-medium">
                    Custom badge text
                    <Input
                      aria-label="Custom badge text"
                      value={activeDraft.custom_offer_text ?? ""}
                      maxLength={24}
                      placeholder="e.g. FLAT 30% OFF"
                      onChange={(event) =>
                        commitPricing((current) => ({ ...current, custom_offer_text: event.target.value }))
                      }
                    />
                  </Label>
                ) : null}
                {needsMrpHint ? (
                  <p className="text-xs text-amber-700">Add MRP to calculate SAVE/% OFF.</p>
                ) : null}
                <LabeledSlider
                  label="Offer Badge Size"
                  min={-40}
                  max={40}
                  step={5}
                  suffix="%"
                  value={activeDraft.offer_badge_size ?? 0}
                  onChange={(offer_badge_size) => commitPricing((current) => ({ ...current, offer_badge_size }))}
                />
              </Section>

              <Section title="Pricing Container Settings" tone="warm">
                <Label className="grid gap-1 text-sm font-medium">
                  Container Style Override
                  <Select
                    value={activeDraft.pricing_container_style ?? "global"}
                    onValueChange={(value) =>
                      commitPricing((current) => ({
                        ...current,
                        pricing_container_style: value as PricingStyle,
                        show_offer_badge: value === "custom" ? true : current.show_offer_badge,
                      }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue>
                        {(value: unknown) => PRICE_STYLE_LABELS[String(value)] ?? "Global"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="global">Use Global Default</SelectItem>
                      <SelectItem value="clean">Clean</SelectItem>
                      <SelectItem value="mrp_sale_save">MRP + Save</SelectItem>
                      <SelectItem value="modern_chevron">Modern Chevron</SelectItem>
                      <SelectItem value="custom">Custom</SelectItem>
                      <SelectItem value="minimal">Minimal</SelectItem>
                      <SelectItem value="pill">Pill</SelectItem>
                      <SelectItem value="box">Box</SelectItem>
                    </SelectContent>
                  </Select>
                </Label>
                <LabeledSlider
                  label="Pricing Container Size"
                  min={-40}
                  max={40}
                  step={5}
                  suffix="%"
                  helper="Reduce size to make more room for product images."
                  value={activeDraft.pricing_container_size ?? 0}
                  onChange={(pricing_container_size) => commitPricing((current) => ({ ...current, pricing_container_size }))}
                />
              </Section>

              <Section title="Product Name Settings">
                <LabeledSlider
                  label="Font Size"
                  min={-100}
                  max={100}
                  step={25}
                  suffix="%"
                  helper="Adjust the product name size."
                  value={activeDraft.product_name_font_size ?? 0}
                  onChange={(product_name_font_size) => commit((current) => ({ ...current, product_name_font_size }))}
                />
              </Section>

              <Section title="Card Background">
                <Label className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-2 text-sm font-medium">
                  <input
                    type="color"
                    aria-label="Card background color"
                    className="h-9 w-11 rounded-md border bg-transparent p-1"
                    value={cardBackgroundInputValue}
                    onInput={(event) => scheduleCardBackgroundPreview(event.currentTarget.value)}
                    onChange={(event) => {
                      if (event.nativeEvent.type === "input") return
                      commitCardBackground(event.target.value)
                    }}
                  />
                  <Input
                    value={cardBackgroundInputValue}
                    onChange={(event) => commitCardBackground(event.target.value)}
                    className="font-mono text-xs uppercase"
                  />
                </Label>
                <Toggle
                  label="Transparent card"
                  checked={Boolean(activeDraft.card_transparent)}
                  onChange={(card_transparent) => commit((current) => ({ ...current, card_transparent }))}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    commit((current) => ({
                      ...current,
                      card_background_color: DEFAULT_PRODUCT_CARD_BACKGROUND,
                      card_background_color_override: false,
                      card_transparent: false,
                    }))
                  }
                >
                  Reset to template default
                </Button>
              </Section>

              <details className="rounded-lg border bg-background p-3.5">
                <summary className="cursor-pointer text-xs font-bold uppercase tracking-wide">Advanced — Image position</summary>
                <div className="mt-3 grid gap-2.5">
                  <LabeledSlider
                    label="Image X offset"
                    min={-50}
                    max={50}
                    suffix="%"
                    value={activeDraft.image_offset_x ?? 0}
                    onChange={(image_offset_x) => commit((current) => ({ ...current, image_offset_x }))}
                  />
                  <LabeledSlider
                    label="Image Y offset"
                    min={-50}
                    max={50}
                    suffix="%"
                    value={activeDraft.image_offset_y ?? 0}
                    onChange={(image_offset_y) => commit((current) => ({ ...current, image_offset_y }))}
                  />
                </div>
              </details>

              <Section title="Danger Zone" tone="danger">
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="destructive" size="sm" onClick={() => setConfirmRemoveOpen(true)}>
                    Remove from Flyer
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={resetProductEdits}>
                    Clear product edits
                  </Button>
                </div>
              </Section>
            </section>
          </div>

          <footer className="flex justify-end gap-2 border-t bg-background px-5 py-3">
            <Button type="button" variant="outline" onClick={cancelAndClose}>Cancel</Button>
            <Button type="button" className="bg-[#ED1648] text-white hover:bg-[#d91442]" onClick={saveAndClose}>
              Save Changes
            </Button>
          </footer>
        </DialogContent>
      </Dialog>

      <ProductLookupDialog
        open={lookupOpen}
        onOpenChange={setLookupOpen}
        onPick={(pick) => {
          commitImage((current) => applyProductImageOverride(current, pick.image_url))
        }}
      />

      <ProductLookupDialog
        open={replaceLookupOpen}
        onOpenChange={setReplaceLookupOpen}
        onPick={replaceProductFromPick}
      />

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
