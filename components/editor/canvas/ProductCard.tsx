"use client"

import { memo } from "react"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { formatInr, getOfferBadgeText, getSaveAmount } from "@/lib/discount"
import type { Lang, OfferBadgeType, PriceTagStyle, ProductState } from "@/lib/types"
import { cn } from "@/lib/utils"

type PricingStyle = PriceTagStyle | NonNullable<ProductState["pricing_container_style"]>

interface ProductCardProps {
  id: string
  image_url: string | null
  name: string
  sale_price: number
  regular_price?: number | null
  unit?: string | null
  language: Lang
  badgeStyle: "standard_retail" | "classic_price_badge" | "red-left" | "red-floating" | "boxed" | "pill"
  badgeColor: string
  mrpBadgeColor?: string
  discountBadgeBg?: string
  borderColor?: string
  cardBackground: string
  cardTransparent?: boolean
  cardRadius: number
  imageScale: number
  imageOffsetX?: number
  imageOffsetY?: number
  priceBadgeSize: number
  mrpBadgeSize?: number
  pricingContainerStyle?: PricingStyle
  pricingContainerSize?: number
  offerBadgeType?: OfferBadgeType
  customOfferText?: string
  offerBadgeSize?: number
  productNameFontSize?: number
  showPrice: boolean
  showMRP: boolean
  showDiscount: boolean
  showName: boolean
  testId?: string
  isSelected: boolean
  onSelect: () => void
}

function splitOfferText(text: string | null) {
  if (!text) return null
  if (text.startsWith("SAVE ")) {
    return { label: "SAVE", value: text.replace("SAVE ", "") }
  }
  return { label: "", value: text }
}

function ProductCardComponent({
  id,
  image_url,
  name,
  sale_price,
  regular_price,
  unit,
  language,
  badgeColor,
  mrpBadgeColor = "#F97316",
  discountBadgeBg = "#15803D",
  borderColor = "rgba(4, 120, 87, 0.2)",
  cardBackground,
  cardTransparent = false,
  cardRadius,
  imageScale,
  imageOffsetX = 0,
  imageOffsetY = 0,
  priceBadgeSize,
  mrpBadgeSize = 0,
  pricingContainerStyle = "retail_split",
  pricingContainerSize = 0,
  offerBadgeType = "save",
  customOfferText,
  offerBadgeSize = 0,
  productNameFontSize = 0,
  showPrice,
  showMRP,
  showDiscount,
  showName,
  testId,
  isSelected,
  onSelect,
}: ProductCardProps) {
  const hasSalePrice = Number.isFinite(sale_price) && sale_price > 0
  const saveAmount = hasSalePrice ? getSaveAmount(regular_price, sale_price) : 0
  const hasMrp = showMRP && saveAmount > 0
  const hasOfferSavings = saveAmount > 0
  const offerText = showDiscount && hasOfferSavings
    ? getOfferBadgeText(
        { id, name, sale_price, regular_price },
        {
          show_price: showPrice,
          show_mrp: showMRP,
          show_offer_badge: showDiscount,
          offer_badge_type: offerBadgeType,
          price_tag_style: pricingContainerStyle === "mrp_sale_save" || pricingContainerStyle === "classic_red" || pricingContainerStyle === "minimal" ? pricingContainerStyle : "mrp_sale_save",
          price_position: "top-left",
          mrp_position: "left_block",
          offer_badge_position: "top-right",
          price_badge_color: badgeColor,
          mrp_badge_color: mrpBadgeColor,
          offer_badge_color: discountBadgeBg,
          lock_price_positions: true,
          price_badge_size: priceBadgeSize,
          mrp_badge_size: mrpBadgeSize,
          offer_badge_size: offerBadgeSize,
        },
        { custom_offer_text: customOfferText }
      )
    : null
  const offerParts = splitOfferText(offerText)
  const resolvedStyle = pricingContainerStyle === "global"
    ? "clean"
    : pricingContainerStyle === "retail_split"
      ? "mrp_sale_save"
    : pricingContainerStyle ?? "clean"
  const priceScale = 1 + (priceBadgeSize + pricingContainerSize) / 200
  const mrpScale = 1 + mrpBadgeSize / 100
  const badgeScale = 1 + offerBadgeSize / 100
  const nameFontSize = Math.max(9, 11 * (1 + productNameFontSize / 100))
  const effectiveImageScale = Number.isFinite(imageScale) && imageScale > 0 ? imageScale : 1
  const imageTransform = `translate(${imageOffsetX}%, ${imageOffsetY}%) scale(${effectiveImageScale})`
  const compact = resolvedStyle === "minimal"

  return (
    <article
      data-testid={testId}
      data-product-card="true"
      data-product-id={id}
      className={cn(
        "group relative grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden border transition",
        isSelected && "ring-2 ring-[#ED1648] ring-offset-2"
      )}
      style={{
        background: cardTransparent ? "transparent" : cardBackground,
        borderRadius: cardRadius,
        borderColor,
      }}
      onClick={(event) => {
        event.stopPropagation()
        onSelect()
      }}
    >
      <div className="relative">
        {showPrice && !hasSalePrice ? (
          // Editor-only nudge: exports never show a fake ₹0 for missing prices.
          <div data-editor-only="true" className="px-2 pt-1.5 pb-0.5">
            <span className="inline-block rounded-full border border-dashed border-[#ED1648]/45 bg-white/85 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-[#ED1648]">
              Add price
            </span>
          </div>
        ) : null}
        {showPrice && hasSalePrice ? (
          resolvedStyle === "clean" ? (
            <div
              data-testid="price-strip"
              className="px-2 pt-1.5 pb-0.5 leading-none"
              style={{ transform: `scale(${priceScale})`, transformOrigin: "left top" }}
            >
              {hasMrp ? (
                <div className="mb-0.5 text-[9px] font-semibold line-through" style={{ color: "#9CA3AF", transform: `scale(${mrpScale})`, transformOrigin: "left top" }}>
                  MRP {formatInr(regular_price)}
                </div>
              ) : null}
              <div
                data-testid="price"
                className="text-xl font-black leading-none"
                style={{ color: badgeColor }}
              >
                {formatInr(sale_price)}
              </div>
              {unit ? (
                <div className={cn("mt-0.5 text-[9px] font-semibold", language === "en" && "uppercase")} style={{ color: "#9CA3AF" }}>
                  /{unit}
                </div>
              ) : null}
            </div>
          ) : (
            <div
              data-testid="price-strip"
              className={cn(
                "flex min-h-[34px] flex-col items-start justify-center overflow-hidden px-2 py-1 leading-none text-white",
                compact && "min-h-[28px]",
                resolvedStyle === "pill" && "m-1 rounded-full",
                resolvedStyle === "box" && "m-1 rounded border border-white/35"
              )}
              style={{
                background: resolvedStyle === "minimal" ? "#2D3340" : badgeColor,
                transform: `scale(${priceScale})`,
                transformOrigin: "left center",
              }}
            >
              {hasMrp ? (
                <span className="text-[8px] font-black opacity-90" style={{ transform: `scale(${mrpScale})`, transformOrigin: "left center" }}>
                  MRP <span className="line-through">{formatInr(regular_price)}</span>
                </span>
              ) : null}
              <span data-testid="price" className={cn("whitespace-nowrap font-black leading-none", compact ? "text-sm" : "text-lg")}>
                {formatInr(sale_price)}
              </span>
              {unit ? (
                <span className={cn("mt-0.5 max-w-full truncate text-[9px] font-extrabold leading-none opacity-95", language === "en" && "uppercase")}>
                  /{unit}
                </span>
              ) : null}
            </div>
          )
        ) : null}

        {offerParts ? (
          <div
            className="absolute right-1 top-1 z-10 flex flex-col items-center justify-center rounded-full px-1.5 py-1.5 text-center leading-none text-white"
            style={{
              background: discountBadgeBg,
              minWidth: compact ? 28 : 36,
              minHeight: compact ? 28 : 36,
              transform: `scale(${badgeScale})`,
              transformOrigin: "top right",
            }}
          >
            {offerParts.label ? <span className="text-[7px] font-black uppercase tracking-tight">{offerParts.label}</span> : null}
            <span className="text-[9px] font-black uppercase">{offerParts.value}</span>
          </div>
        ) : null}
      </div>

      <div className="relative flex min-h-0 items-center justify-center overflow-hidden bg-transparent">
        <SafeProductImage
          src={image_url}
          alt={name}
          fallbackName={name}
          className="h-full max-h-full w-full max-w-full object-contain transition-transform"
          style={{ transform: imageTransform }}
        />
      </div>

      <div className="grid min-h-[30px] place-items-center border-t px-2 py-1.5 text-center" style={{ borderColor }}>
        {showName ? <div data-testid="product-name" className="line-clamp-2 font-black leading-tight" style={{ fontSize: nameFontSize }}>{name}</div> : null}
      </div>
    </article>
  )
}

function areProductCardPropsEqual(prev: ProductCardProps, next: ProductCardProps) {
  return (
    prev.id === next.id &&
    prev.image_url === next.image_url &&
    prev.name === next.name &&
    prev.sale_price === next.sale_price &&
    prev.regular_price === next.regular_price &&
    prev.unit === next.unit &&
    prev.language === next.language &&
    prev.badgeStyle === next.badgeStyle &&
    prev.badgeColor === next.badgeColor &&
    prev.mrpBadgeColor === next.mrpBadgeColor &&
    prev.discountBadgeBg === next.discountBadgeBg &&
    prev.borderColor === next.borderColor &&
    prev.cardBackground === next.cardBackground &&
    prev.cardTransparent === next.cardTransparent &&
    prev.cardRadius === next.cardRadius &&
    prev.imageScale === next.imageScale &&
    prev.imageOffsetX === next.imageOffsetX &&
    prev.imageOffsetY === next.imageOffsetY &&
    prev.priceBadgeSize === next.priceBadgeSize &&
    prev.mrpBadgeSize === next.mrpBadgeSize &&
    prev.pricingContainerStyle === next.pricingContainerStyle &&
    prev.pricingContainerSize === next.pricingContainerSize &&
    prev.offerBadgeType === next.offerBadgeType &&
    prev.customOfferText === next.customOfferText &&
    prev.offerBadgeSize === next.offerBadgeSize &&
    prev.productNameFontSize === next.productNameFontSize &&
    prev.showPrice === next.showPrice &&
    prev.showMRP === next.showMRP &&
    prev.showDiscount === next.showDiscount &&
    prev.showName === next.showName &&
    prev.testId === next.testId &&
    prev.isSelected === next.isSelected
  )
}

export const ProductCard = memo(ProductCardComponent, areProductCardPropsEqual)
