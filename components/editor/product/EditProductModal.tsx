"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from "react"
import { ClipboardPaste, Loader2, RefreshCw, Upload } from "lucide-react"
import dynamic from "next/dynamic"
import { HexColorPicker } from "react-colorful"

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
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { getProductPriceValues, normalizePricingSettings, resolveProductPricingSettings } from "@/lib/discount"
import { useAccountAccess } from "@/lib/billing/account-access"
import { makeDefaultProductState } from "@/lib/flyer"
import { saveLocalImage, type LocalImageSource } from "@/lib/image-storage"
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

function clampSliderValue(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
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
  const hasCenter = min < 0 && max > 0 && Math.abs(min) === max
  const latestValueRef = useRef(value)
  const interactingRef = useRef(false)

  useEffect(() => {
    latestValueRef.current = value
  }, [value])

  useEffect(() => () => {
    if (interactingRef.current) onChange(latestValueRef.current)
  }, [onChange])

  function handleSliderChange(nextValue: number) {
    latestValueRef.current = nextValue
    interactingRef.current = true
    onChange(nextValue)
  }

  function flushSlider(nextValue = latestValueRef.current) {
    latestValueRef.current = nextValue
    interactingRef.current = false
    onChange(nextValue)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const stepValue = step || 1
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault()
      flushSlider(clampSliderValue(latestValueRef.current + stepValue, min, max))
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault()
      flushSlider(clampSliderValue(latestValueRef.current - stepValue, min, max))
    } else if (event.key === "Home") {
      event.preventDefault()
      flushSlider(min)
    } else if (event.key === "End") {
      event.preventDefault()
      flushSlider(max)
    }
  }

  return (
    <div className="grid gap-1.5" data-label={label}>
      <div className="flex items-center justify-between gap-2 whitespace-nowrap text-sm font-semibold text-foreground">
        <span>{label}</span>
        <span className="font-mono text-xs font-semibold text-[#00AEEF] dark:text-blue-400">
          {absolute ? `${value}${suffix}` : valueLabel(value, suffix)}
        </span>
      </div>
      <div className="relative flex items-center py-1">
        {hasCenter && (
          <div className="pointer-events-none absolute left-1/2 top-1/2 z-0 h-3 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-300 dark:bg-zinc-600" />
        )}
        <Slider
          className="relative z-10 flex-1"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={[value]}
          onValueChange={(next) => handleSliderChange(sliderValue(next))}
          onValueCommitted={(next) => flushSlider(sliderValue(next))}
          onPointerUp={() => flushSlider()}
          onPointerCancel={() => flushSlider()}
          onTouchEnd={() => flushSlider()}
          onKeyDown={handleKeyDown}
        />
      </div>
      {ticks ? (
        <div className="flex justify-between text-[10px] font-medium text-muted-foreground">
          <span>{ticks[0]}</span>
          <span>{ticks[1]}</span>
          <span>{ticks[2]}</span>
        </div>
      ) : hasCenter ? (
        <div className="flex justify-between text-[10px] font-medium text-muted-foreground">
          <span>{min}{suffix}</span>
          <span>0{suffix}</span>
          <span>+{max}{suffix}</span>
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

function firstImageFile(files: FileList | null | undefined) {
  if (!files) return null
  return Array.from(files).find((file) => file.type.startsWith("image/")) ?? null
}

function ProductImageUploadDialog({
  open,
  onOpenChange,
  onImageReady,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImageReady: (imageUrl: string) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)

  const handleFile = useCallback(async (file: File | null, source: LocalImageSource) => {
    if (!file) {
      toast.error("Please choose an image file")
      return
    }

    setBusy(true)
    try {
      const imageUrl = await saveLocalImage(file, source)
      if (!imageUrl) {
        toast.error("Could not process this image. Try a smaller file or a different format.")
        return
      }
      onImageReady(imageUrl)
      toast.success("Product image updated")
      onOpenChange(false)
    } catch (error) {
      console.error("Product image upload failed:", error)
      toast.error("Could not upload product image")
    } finally {
      setBusy(false)
      setDragging(false)
    }
  }, [onImageReady, onOpenChange])

  useEffect(() => {
    if (!open) return
    function handlePaste(event: ClipboardEvent) {
      const file = firstImageFile(event.clipboardData?.files)
      if (!file) return
      event.preventDefault()
      void handleFile(file, "pasted")
    }
    document.addEventListener("paste", handlePaste)
    return () => document.removeEventListener("paste", handlePaste)
  }, [handleFile, open])

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    void handleFile(firstImageFile(event.dataTransfer.files), "editor-upload")
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      if (!busy) onOpenChange(nextOpen)
    }}>
      <DialogContent
        overlayClassName="!z-[130] bg-black/70 supports-backdrop-filter:backdrop-blur-md"
        className="!z-[131] w-[min(430px,94vw)] max-w-none gap-0 overflow-hidden rounded-2xl bg-background p-0 shadow-2xl sm:max-w-none"
        showCloseButton={!busy}
      >
        <DialogHeader className="border-b px-5 py-4">
          <DialogTitle>Upload product image</DialogTitle>
          <DialogDescription>
            Add a local product photo or paste a screenshot from the clipboard.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 p-5">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="flex h-12 items-center justify-center gap-2 rounded-[8px] border border-[#FACC15] bg-[#FACC15]/10 px-3 text-sm font-bold text-foreground transition hover:bg-[#FACC15]/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
            Choose image from computer
          </button>
          <input
            ref={inputRef}
            data-testid="product-image-upload-input"
            type="file"
            accept="image/*"
            className="hidden"
            disabled={busy}
            onChange={(event) => {
              void handleFile(firstImageFile(event.target.files), "editor-upload")
              event.target.value = ""
            }}
          />

          <div
            role="button"
            tabIndex={0}
            onDragEnter={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onPaste={(event) => {
              const file = firstImageFile(event.clipboardData.files)
              if (!file) return
              event.preventDefault()
              void handleFile(file, "pasted")
            }}
            className={`grid min-h-28 place-items-center rounded-[8px] border border-dashed px-4 py-5 text-center transition ${
              dragging ? "border-[#00AEEF] bg-[#00AEEF]/10" : "border-border bg-muted/30"
            }`}
          >
            <span className="grid gap-2 text-sm font-semibold text-foreground">
              <ClipboardPaste className="mx-auto size-5 text-muted-foreground" aria-hidden />
              Paste screenshot here
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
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
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false)
  const [uploadImageOpen, setUploadImageOpen] = useState(false)
  const [replaceLookupOpen, setReplaceLookupOpen] = useState(false)
  const [isRemovingBg, setIsRemovingBg] = useState(false)
  const [bgProgress, setBgProgress] = useState<number | null>(null)
  const { access } = useAccountAccess()

  const initialDraft = useMemo(() => {
    if (!product || !state) return null
    return normalizeProductControls(state, product)
  }, [product, state])
  const [draft, setDraft] = useState<ProductState | null>(initialDraft)
  const draftRef = useRef<ProductState | null>(initialDraft)

  useEffect(() => {
    if (open) {
      draftRef.current = initialDraft
      setDraft(initialDraft)
    }
  }, [initialDraft, open])

  function stageDraft(nextDraft: ProductState | null) {
    draftRef.current = nextDraft
    setDraft(nextDraft)
  }

  function updateDraft(updater: (current: ProductState) => ProductState | null) {
    setDraft((current) => {
      const base = draftRef.current ?? current
      const next = base ? updater(base) : current
      draftRef.current = next
      return next
    })
  }

  const { schedulePreview: scheduleCardBackgroundPreview, cancelPreview: cancelCardBackgroundPreview } = useRafColorPreview(
    (value) => {
      updateDraft((current) => (
        product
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
    updateDraft((current) => normalizeProductControls(updater(current), activeProduct))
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
    const baseDraft = draftRef.current ?? activeDraft
    const nextState = normalizeProductControls(updater(baseDraft), activeProduct)
    stageDraft(nextState)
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
    stageDraft(normalizeProductControls({ ...base, layout: activeDraft.layout ?? null }, activeProduct))
  }

  function saveAndClose() {
    if (!ensureCanEditProducts()) return
    const nextState = normalizeProductControls(draftRef.current ?? activeDraft, activeProduct)
    onChange(nextState)
    // Remember the edited price / MRP / name / unit / image on store inventory so
    // the shopkeeper never has to re-type them on the next flyer. Best-effort.
    syncFlyerProductToInventory(activeProduct, nextState)
    onOpenChange(false)
  }

  function cancelAndClose() {
    stageDraft(initialDraft)
    onOpenChange(false)
  }

  function hasUnsavedChanges() {
    if (!initialDraft || !draftRef.current) return false
    return JSON.stringify(normalizeProductControls(draftRef.current, activeProduct)) !== JSON.stringify(normalizeProductControls(initialDraft, activeProduct))
  }

  function requestDialogClose() {
    if (hasUnsavedChanges()) {
      setConfirmDiscardOpen(true)
      return
    }
    cancelAndClose()
  }

  const removableImageUrl = activeDraft.override?.custom_image_url || activeDraft.custom_image_url || activeProduct.image_url || null

  async function handleRemoveBackground() {
    if (!removableImageUrl) return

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
      const response = await fetch(removableImageUrl)
      if (!response.ok) {
        throw new Error(`image fetch failed (HTTP ${response.status})`)
      }
      const blob = await response.blob()
      const file = new File([blob], "image.png", { type: blob.type })

      const dataUrl = await saveLocalImage(file, "editor-upload", true)
      if (!dataUrl) {
        toast.error("Could not process this image. Try a smaller file or a different format.")
        return
      }

      setBgProgress(100)
      commitImage((current) => applyProductImageOverride(current, dataUrl))
    } catch (err) {
      console.error("Background Removal Error:", err)
      const detail = err instanceof Error && err.message ? `: ${err.message.slice(0, 90)}` : ""
      toast.error(`Failed to remove background${detail}`)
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
      <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : requestDialogClose())}>
        <DialogContent
          overlayClassName="bg-black/65 supports-backdrop-filter:backdrop-blur-md"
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
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1 border-[#EAB308] text-[#FACC15] hover:border-[#FACC15] hover:bg-[#EAB308]/10 hover:text-[#FDE68A]"
                  onClick={() => {
                    if (ensureCanEditProducts()) setUploadImageOpen(true)
                  }}
                >
                  <Upload /> Upload Image
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1 border-[#22C55E] text-[#86EFAC] hover:border-[#4ADE80] hover:bg-[#22C55E]/10 hover:text-[#BBF7D0]"
                  onClick={() => setReplaceLookupOpen(true)}
                >
                  <RefreshCw /> Replace Product
                </Button>
              </div>
              {removableImageUrl ? (
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm" 
                  onClick={() => void handleRemoveBackground()} 
                  disabled={isRemovingBg}
                  className="border-[#ED1648] text-[#ED1648] hover:border-[#ED1648] hover:bg-[#ED1648]/10 hover:text-[#ED1648] disabled:opacity-100"
                >
                  {isRemovingBg ? (
                    <span className="inline-flex items-center text-[#22C55E]">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {bgProgress !== null ? `Removing Background (${bgProgress}%)...` : "Removing Background..."}
                    </span>
                  ) : "Remove Background"}
                </Button>
              ) : null}
              {isRemovingBg ? (
                <p className="text-[11px] leading-snug text-muted-foreground">
                  First use downloads a ~50 MB AI model and can take a few minutes on slower
                  connections. Keep this dialog open.
                </p>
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
                {/* Graph-based color picker (react-colorful) — replaces the
                   native <input type="color"> which fell back to a browser-
                   specific picker on tablet/Android that users could not
                   rely on to pick a custom color. schedulePreview streams
                   rAF-coalesced updates during drag; commit is called on
                   release via onPointerUp. */}
                <div className="grid gap-2">
                  <HexColorPicker
                    color={cardBackgroundInputValue}
                    onChange={scheduleCardBackgroundPreview}
                    onPointerUp={() => commitCardBackground(cardBackgroundInputValue)}
                    style={{ width: 200, height: 160 }}
                  />
                  <Input
                    aria-label="Card background color"
                    value={cardBackgroundInputValue}
                    onChange={(event) => commitCardBackground(event.target.value)}
                    className="font-mono text-xs uppercase"
                  />
                </div>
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

              <Section title="Edit Image Position">
                <div className="grid gap-2.5">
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
              </Section>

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

      <ProductImageUploadDialog
        open={uploadImageOpen}
        onOpenChange={setUploadImageOpen}
        onImageReady={(imageUrl) => {
          commitImage((current) => applyProductImageOverride(current, imageUrl))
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

      <AlertDialog open={confirmDiscardOpen} onOpenChange={setConfirmDiscardOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard changes?</AlertDialogTitle>
            <AlertDialogDescription>
              You have unsaved product edits. Discard them and close this dialog?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              className="bg-[#ED1648] hover:bg-[#d91442]"
              onClick={() => {
                setConfirmDiscardOpen(false)
                cancelAndClose()
              }}
            >
              Discard changes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>


    </>
  )
}
