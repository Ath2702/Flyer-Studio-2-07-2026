"use client"

import { useEffect, useState } from "react"
import { AlertTriangle, Camera } from "lucide-react"

import { ProductCard } from "@/components/flyer-templates/_shared/ProductCard"
import { ProductLookupDialog } from "@/components/product-lookup/ProductLookupDialog"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import type { ProductState } from "@/lib/types"

type PricingStyle = ProductState["pricing_container"]["style_override"]

const visibilityItems = [
  { key: "show_price", label: "Price" },
  { key: "show_mrp_label", label: "MRP Label" },
  { key: "show_offer_badge", label: "Offer Badge" },
] as const

const badgeTypes = [
  { value: "percentage", label: "Percentage" },
  { value: "save", label: "SAVE" },
  { value: "custom", label: "Custom" },
] as const

const pricingStyles: Array<{ value: PricingStyle; label: string }> = [
  { value: "default", label: "Use Global Default" },
  { value: "compact-pill", label: "Compact Pill" },
  { value: "boxed", label: "Boxed" },
  { value: "floating-badge", label: "Floating Badge" },
  { value: "strikethrough-stack", label: "Strikethrough Stack" },
]

function firstValue(value: number | readonly number[]) {
  return Array.isArray(value) ? value[0] ?? 0 : value
}

function valueLabel(value: number): string {
  if (value === 0) return "Normal"
  return value > 0 ? `+${value}%` : `${value}%`
}

function tickLabel(value: number): string {
  return value > 0 ? `+${value}%` : `${value}%`
}

function numericValue(value: string) {
  if (value === "") return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function normalizeProductState(state: ProductState): ProductState {
  return {
    ...state,
    override: {
      ...state.override,
      image_scale_pct: state.override.image_scale_pct ?? 100,
    },
    visibility: {
      show_price: state.visibility?.show_price ?? true,
      show_mrp_label: state.visibility?.show_mrp_label ?? true,
      show_offer_badge: state.visibility?.show_offer_badge ?? true,
    },
    offer_badge: {
      type: state.offer_badge?.type ?? "percentage",
      custom_text: state.offer_badge?.custom_text,
      size_pct: state.offer_badge?.size_pct ?? 0,
    },
    pricing_container: {
      style_override: state.pricing_container?.style_override ?? "default",
      size_pct: state.pricing_container?.size_pct ?? state.pricing_container_size_pct ?? 0,
    },
    name_font_size_pct: state.name_font_size_pct ?? 0,
  }
}

function LabeledSlider({
  label,
  value,
  min,
  max,
  step,
  ticks,
  onChange,
  helpText,
  formatValue = valueLabel,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  ticks: number[]
  onChange: (value: number) => void
  helpText?: string
  formatValue?: (value: number) => string
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 text-sm font-semibold">
        <span>{label}</span>
        <span className="text-muted-foreground">{formatValue(value)}</span>
      </div>
      <Slider min={min} max={max} step={step} value={[value]} onValueChange={(next) => onChange(firstValue(next))} />
      <div className="flex justify-between text-[10px] font-medium text-muted-foreground">
        {ticks.map((tick) => (
          <span key={tick}>{tickLabel(tick)}</span>
        ))}
      </div>
      {helpText ? <p className="text-xs text-muted-foreground">{helpText}</p> : null}
    </div>
  )
}

export function EditProductDialog({
  state,
  open,
  onOpenChange,
  onSave,
}: {
  state?: ProductState
  open: boolean
  onOpenChange: (open: boolean) => void
  onSave: (state: ProductState) => void
}) {
  const [draft, setDraft] = useState<ProductState | undefined>(() => (state ? normalizeProductState(state) : undefined))
  const [lookupOpen, setLookupOpen] = useState(false)

  useEffect(() => {
    setDraft(state ? normalizeProductState(state) : undefined)
  }, [state])

  if (!draft) return null

  const missingMrp = draft.offer_badge.type === "percentage" && !draft.override.regular_price

  function updateOverride(override: Partial<ProductState["override"]>) {
    setDraft((current) => (current ? { ...current, override: { ...current.override, ...override } } : current))
  }

  function updatePricingContainer(pricing_container: Partial<ProductState["pricing_container"]>) {
    setDraft((current) =>
      current
        ? {
            ...current,
            pricing_container: {
              ...current.pricing_container,
              ...pricing_container,
            },
          }
        : current
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="edit-product-dialog" className="grid max-h-[90vh] w-[95vw] max-w-4xl grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-4xl">
        <DialogHeader className="border-b p-4">
          <DialogTitle className="text-xl font-bold">Edit Product</DialogTitle>
        </DialogHeader>

        <div className="grid min-h-0 md:grid-cols-[38%_62%]">
          <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto border-r bg-blue-50/30 p-6">
            <div className="text-center text-sm font-medium text-foreground">Live Preview</div>
            <button
              type="button"
              onClick={() => setLookupOpen(true)}
              className="group relative rounded-xl border-2 border-dashed border-primary/30 bg-blue-50/30 p-4 text-left transition hover:border-primary hover:bg-primary/10"
              aria-label="Open product lookup"
              data-testid="open-product-lookup"
            >
              <div className="mx-auto h-[320px] w-[220px] pointer-events-none">
                <ProductCard state={draft} currency="INR" priceTextColor="#ffffff" mrpTextColor="#111111" priceHue={0} mrpHue={0} globalPriceSize={0} nameFontSize={0} />
              </div>
              <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-primary px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-primary-foreground shadow opacity-90 group-hover:opacity-100">
                <Camera className="size-3" aria-hidden /> Lookup
              </span>
            </button>
            <p className="text-center text-xs text-muted-foreground">Updates in real-time &middot; click image to search catalog</p>

            <LabeledSlider
              label="Image Scale"
              value={draft.override.image_scale_pct ?? 100}
              min={50}
              max={150}
              step={5}
              ticks={[50, 100, 150]}
              onChange={(image_scale_pct) => updateOverride({ image_scale_pct })}
              formatValue={(value) => `${value}%`}
            />

            <div className="flex flex-col gap-2">
              <Label htmlFor="product-editor-name">Product Name</Label>
              <Input id="product-editor-name" value={draft.override.name ?? ""} maxLength={100} onChange={(event) => updateOverride({ name: event.target.value })} />
              <div className="text-right text-xs text-muted-foreground">{draft.override.name?.length ?? 0}/100 characters</div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="product-editor-price">Price</Label>
              <Input id="product-editor-price" type="number" value={draft.override.sale_price ?? ""} onChange={(event) => updateOverride({ sale_price: numericValue(event.target.value) })} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="product-editor-mrp">MRP (Optional)</Label>
              <Input
                id="product-editor-mrp"
                type="number"
                placeholder="0.00"
                value={draft.override.regular_price ?? ""}
                onChange={(event) => updateOverride({ regular_price: numericValue(event.target.value) })}
              />
            </div>
          </aside>

          <section className="flex min-h-0 flex-col gap-4 overflow-y-auto p-6">
            <div className="flex flex-col gap-3 rounded-[8px] border bg-background p-4">
              <h3 className="text-base font-semibold">Visibility Settings</h3>
              {visibilityItems.map(({ key, label }) => (
                <label key={key} className="flex items-center gap-3 text-sm font-medium">
                  <Switch checked={draft.visibility[key]} onCheckedChange={(checked) => setDraft({ ...draft, visibility: { ...draft.visibility, [key]: checked } })} />
                  {label}
                </label>
              ))}
            </div>

            <div className="flex flex-col gap-4 rounded-[8px] border border-blue-100 bg-blue-50/40 p-4">
              <h3 className="text-base font-semibold">Offer Badge Settings</h3>
              <RadioGroup
                value={draft.offer_badge.type}
                onValueChange={(type) => setDraft({ ...draft, offer_badge: { ...draft.offer_badge, type: type as ProductState["offer_badge"]["type"] } })}
                className="flex flex-wrap gap-5"
              >
                {badgeTypes.map((item) => (
                  <Label key={item.value} className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                    <RadioGroupItem value={item.value} />
                    {item.label}
                  </Label>
                ))}
              </RadioGroup>

              {draft.offer_badge.type === "percentage" ? (
                <p className="text-xs text-muted-foreground">Discount percentage will be auto-calculated from MRP and Price</p>
              ) : null}
              {draft.offer_badge.type === "save" ? <p className="text-xs text-muted-foreground">Shows the rupee amount saved (MRP - Price)</p> : null}
              {draft.offer_badge.type === "custom" ? (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="custom-badge-text">Custom badge text</Label>
                  <Input
                    id="custom-badge-text"
                    value={draft.offer_badge.custom_text ?? ""}
                    maxLength={24}
                    onChange={(event) => setDraft({ ...draft, offer_badge: { ...draft.offer_badge, custom_text: event.target.value } })}
                    placeholder="e.g. FLAT 30% OFF"
                  />
                </div>
              ) : null}

              {missingMrp ? (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  <AlertTriangle className="mt-0.5 shrink-0" aria-hidden />
                  <span>MRP required to calculate discount percentage</span>
                </div>
              ) : null}

              <LabeledSlider
                label="Offer Badge Size"
                value={draft.offer_badge.size_pct}
                min={-100}
                max={100}
                step={25}
                ticks={[-100, -75, -50, -25, 0, 25, 50, 75, 100]}
                onChange={(size_pct) => setDraft({ ...draft, offer_badge: { ...draft.offer_badge, size_pct } })}
                helpText="Adjust the size of the offer badge"
              />
            </div>

            <div className="flex flex-col gap-4 rounded-[8px] border border-amber-100 bg-amber-50/50 p-4">
              <h3 className="text-base font-semibold">Pricing Container Settings</h3>
              <div className="flex flex-col gap-2">
                <Label>Container Style Override</Label>
                <Select value={draft.pricing_container.style_override} onValueChange={(style_override) => updatePricingContainer({ style_override: style_override as PricingStyle })}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {pricingStyles.map((style) => (
                        <SelectItem key={style.value} value={style.value}>
                          {style.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Override the global pricing style for this specific product.</p>
              </div>

              <LabeledSlider
                label="Pricing Container Size"
                value={draft.pricing_container.size_pct}
                min={-40}
                max={40}
                step={5}
                ticks={[-40, -30, -20, -10, 0, 10, 20, 30, 40]}
                onChange={(size_pct) => updatePricingContainer({ size_pct })}
                helpText="Reduce pricing container size to make more room for product images"
              />
            </div>

            <div className="flex flex-col gap-4 rounded-[8px] border border-emerald-100 bg-emerald-50/50 p-4">
              <h3 className="text-base font-semibold">Product Name Settings</h3>
              <LabeledSlider
                label="Font Size"
                value={draft.name_font_size_pct}
                min={-100}
                max={100}
                step={25}
                ticks={[-100, -75, -50, -25, 0, 25, 50, 75, 100]}
                onChange={(name_font_size_pct) => setDraft({ ...draft, name_font_size_pct })}
                helpText="Adjust the font size of the product name"
              />
            </div>
          </section>
        </div>

        <footer className="flex justify-end gap-3 border-t bg-background p-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => onSave(normalizeProductState(draft))}>Save Changes</Button>
        </footer>
      </DialogContent>
      <ProductLookupDialog
        open={lookupOpen}
        onOpenChange={setLookupOpen}
        onPick={(pick) =>
          setDraft((current) =>
            current
              ? {
                  ...current,
                  override: {
                    ...current.override,
                    image_url: pick.image_url,
                    name: pick.display_name,
                    sale_price: pick.price ?? current.override.sale_price,
                    regular_price: pick.mrp ?? current.override.regular_price,
                  },
                }
              : current
          )
        }
      />
    </Dialog>
  )
}
