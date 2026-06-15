"use client"

import { Image as ImageIcon, Link2, Palette, Pencil, X } from "lucide-react"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { formatOfferBadge } from "@/lib/discount"
import { formatMoney } from "@/lib/currency"
import { cn } from "@/lib/utils"
import type { ProductState } from "@/lib/types"

interface ProductCardProps {
  state: ProductState
  currency: string
  priceTextColor: string
  mrpTextColor: string
  priceHue: number
  mrpHue: number
  globalPriceSize: number
  nameFontSize: number
  compact?: boolean
  onAction?: (productId: string, action: "edit" | "swap" | "colors" | "remove") => void
}

function ProductImage({ src, alt, scale }: { src?: string | null; alt: string; scale: number }) {
  // SafeProductImage renders loading="lazy" and uses generated Package-style artwork instead of product-name text.
  return <SafeProductImage src={src} alt={alt} fallbackName={alt} className="p-2 transition duration-300" style={{ transform: `scale(${scale})` }} />
}

function productImageForState(state: ProductState) {
  return state.custom_image_url ?? state.image_url ?? state.override.custom_image_url ?? state.override.image_url ?? null
}

export function ProductCard({
  state,
  currency,
  priceTextColor,
  mrpTextColor,
  priceHue,
  mrpHue,
  globalPriceSize,
  nameFontSize,
  compact = false,
  onAction,
}: ProductCardProps) {
  const name = state.override.name ?? state.productId.replace(/^prod-/, "").replace(/-/g, " ")
  const price = state.override.sale_price ?? 0
  const mrp = state.override.regular_price
  const pricingStyle = state.pricing_container?.style_override ?? "default"
  const productPriceSize = state.pricing_container?.size_pct ?? state.pricing_container_size_pct ?? 0
  const priceScale = 1 + (productPriceSize + globalPriceSize) / 100
  const badgeScale = 1 + state.offer_badge.size_pct / 100
  const imageScale = (state.override.image_scale_pct ?? 100) / 100
  const computedNameSize = Math.max(11, (compact ? 16 : 20) * (1 + (state.name_font_size_pct + nameFontSize) / 100))
  const priceBg = state.per_product_colors?.price_bg ?? "#101010"
  const mrpBg = state.per_product_colors?.mrp_bg ?? "#facc15"
  const badgeBg = state.per_product_colors?.badge_bg ?? "#ff3038"
  const priceText = state.visibility.show_price ? formatMoney(price, currency) : "ASK"
  const mrpNode =
    state.visibility.show_mrp_label && mrp ? (
      <div
        className={cn("px-2 py-0.5 text-xs font-bold", pricingStyle === "strikethrough-stack" ? "rounded-[8px]" : "rounded-full")}
        style={{
          backgroundColor: mrpBg,
          color: mrpTextColor,
          filter: `hue-rotate(${mrpHue}deg)`,
        }}
      >
        MRP <span className="line-through">{formatMoney(mrp, currency)}</span>
      </div>
    ) : null
  const priceNode = (
    <div
      className={cn(
        "text-center font-black leading-none shadow-sm",
        compact ? "text-xl" : "text-3xl",
        pricingStyle === "compact-pill" && "rounded-full px-2 py-1 text-xl",
        pricingStyle === "boxed" && "rounded-[4px] border-2 border-black/20 px-3 py-2",
        pricingStyle === "floating-badge" && "rounded-full px-3 py-1.5 text-xl",
        pricingStyle === "strikethrough-stack" && "rounded-[8px] px-3 py-1.5",
        pricingStyle === "default" && "rounded-[8px] px-3 py-1.5"
      )}
      style={{
        transform: `scale(${priceScale})`,
        backgroundColor: priceBg,
        color: priceTextColor,
        filter: `hue-rotate(${priceHue}deg)`,
      }}
    >
      {priceText}
    </div>
  )

  return (
    <div className="group relative flex h-full min-h-0 flex-col overflow-hidden rounded-[8px] border border-black/10 bg-white p-3 shadow-sm">
      <div className="pointer-events-none absolute right-2 top-2 z-20 flex gap-1 rounded-full bg-white/90 p-1 opacity-0 shadow-sm backdrop-blur transition group-hover:pointer-events-auto group-hover:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100">
        <Popover>
          <PopoverTrigger
            render={
              <Button size="icon-xs" variant="ghost" aria-label="Color overrides">
                <Palette aria-hidden />
              </Button>
            }
          />
          <PopoverContent className="w-48">
            <div className="text-xs font-semibold">Card colors</div>
            <div className="grid grid-cols-3 gap-2">
              {[priceBg, mrpBg, badgeBg].map((color) => (
                <span key={color} className="h-8 rounded-md border" style={{ backgroundColor: color }} />
              ))}
            </div>
            <Button size="sm" onClick={() => onAction?.(state.productId, "colors")}>
              Open colors
            </Button>
          </PopoverContent>
        </Popover>
        <Button size="icon-xs" variant="ghost" aria-label="Swap image" onClick={() => onAction?.(state.productId, "swap")}>
          <Link2 aria-hidden />
        </Button>
        <Button size="icon-xs" variant="ghost" aria-label="Edit product" onClick={() => onAction?.(state.productId, "edit")}>
          <Pencil aria-hidden />
        </Button>
        <Button size="icon-xs" variant="destructive" aria-label="Remove product" onClick={() => onAction?.(state.productId, "remove")}>
          <X aria-hidden />
        </Button>
      </div>

      <div className="group/image relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-[8px] bg-slate-100">
        <ProductImage src={productImageForState(state)} alt={name} scale={imageScale} />
        {state.visibility.show_offer_badge ? (
          <div
            className="absolute left-2 top-2 z-10 rounded-full px-2 py-1 text-[11px] font-black uppercase text-white shadow-sm"
            style={{
              backgroundColor: badgeBg,
              transform: `scale(${badgeScale})`,
              transformOrigin: "top left",
            }}
          >
            {formatOfferBadge(state.offer_badge.type, mrp, price, currency, state.offer_badge.custom_text)}
          </div>
        ) : null}
        {pricingStyle === "floating-badge" ? <div className="absolute right-2 top-2 z-10 origin-top-right">{priceNode}</div> : null}
        {onAction ? (
          <button
            type="button"
            onClick={() => onAction?.(state.productId, "swap")}
            className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition hover:bg-black/40 hover:opacity-100 focus-visible:bg-black/40 focus-visible:opacity-100 focus-visible:outline-none"
            aria-label={`Change image for ${name}`}
          >
            <span className="flex items-center gap-2 rounded-[8px] bg-black/60 px-3 py-1.5 text-sm font-medium">
              <ImageIcon className="h-4 w-4" aria-hidden /> Click to change image
            </span>
          </button>
        ) : null}
      </div>

      <div className="mt-2 flex flex-col items-center gap-1">
        {pricingStyle === "strikethrough-stack" ? mrpNode : null}
        {pricingStyle !== "floating-badge" ? priceNode : null}
        {pricingStyle !== "strikethrough-stack" ? mrpNode : null}
        <div className="line-clamp-2 text-center font-extrabold capitalize leading-tight text-slate-950" style={{ fontSize: computedNameSize }}>
          {name}
        </div>
      </div>
    </div>
  )
}
