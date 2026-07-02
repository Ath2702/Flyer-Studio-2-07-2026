"use client"

import { memo } from "react"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { clampOfferBadgeBlockPosition, clampPriceBlockPosition, formatInr, getOfferBadgeLabel } from "@/lib/discount"
import { resolveProductCardRadius } from "@/lib/product-card-radius"
import type { Lang, OfferBadgeType, PriceTagStyle, ProductCardSize, ProductState } from "@/lib/types"
import { cn } from "@/lib/utils"

type PricingStyle = PriceTagStyle | NonNullable<ProductState["pricing_container_style"]>

interface ProductCardProps {
  id: string
  image_url: string | null
  name: string
  sale_price: number | null
  regular_price?: number | null
  unit?: string | null
  language: Lang
  badgeStyle: "standard_retail" | "classic_price_badge" | "red-left" | "red-floating" | "boxed" | "pill"
  badgeColor: string
  priceBadgeText?: string
  mrpBadgeColor?: string
  discountBadgeBg?: string
  borderColor?: string
  cardBackground: string
  productNameBackground?: string | null
  productNameTextColor?: string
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
  priceBlockPosition?: {
    x: number
    y: number
  }
  offerBadgeBlockPosition?: {
    x: number
    y: number
  }
  productNameFontSize?: number
  sizeVariant?: ProductCardSize
  showPrice: boolean
  showMRP: boolean
  showDiscount: boolean
  showName: boolean
  testId?: string
  isSelected: boolean
  onSelect: () => void
}

// Retail badge palette — kept in one place so every product card is uniform.
const MRP_BADGE_BG = "#FFE600"
const MRP_BADGE_TEXT = "#111827"
const MODERN_CHEVRON_PRICE_BG = "#2563EB"
const MODERN_CHEVRON_MRP_BG = "#F12A1D"
// The modern chevron badge reads a touch small vs. reference flyers, so scale it
// up slightly while keeping it anchored inside the top-left corner.
const MODERN_CHEVRON_SIZE = 1.15
const MODERN_CHEVRON_CORNER_NUDGE = 0 // px
const SAVE_BADGE_DEFAULT = "#15803D"
const PERCENT_BADGE_DEFAULT = "#4B1D83"

// Vertical offset (px) of the price stack from the card top, per size bucket. Keeps the price
// tag sitting on the product image area with breathing room — never stuck to the card top, and
// always clear of the bottom name strip.
// Price stack sits on the top-left of the image area (the SAVE/percent badge lives in the
// opposite top-right corner, so the two never collide).
const PRICE_STACK_TOP_BY_VARIANT: Record<ProductCardSize, number> = {
  small: 4,
  medium: 4,
  large: 4,
  wide: 4,
  tall: 4,
}

// Per-size multipliers for price / name / MRP / offer badge in mixed layouts.
const VARIANT_SCALE: Record<ProductCardSize, { price: number; name: number; mrp: number; badge: number }> = {
  large: { price: 1.32, name: 1.22, mrp: 1.18, badge: 1.18 },
  wide: { price: 1.12, name: 1.08, mrp: 1.06, badge: 1.06 },
  tall: { price: 1.12, name: 1.08, mrp: 1.06, badge: 1.06 },
  medium: { price: 1, name: 1, mrp: 1, badge: 1 },
  small: { price: 0.9, name: 0.94, mrp: 0.94, badge: 0.92 },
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
  priceBadgeText = "#FFFFFF",
  mrpBadgeColor = MRP_BADGE_BG,
  discountBadgeBg = "#15803D",
  borderColor = "rgba(4, 120, 87, 0.2)",
  cardBackground,
  productNameBackground,
  productNameTextColor = "#111827",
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
  priceBlockPosition,
  offerBadgeBlockPosition,
  productNameFontSize = 0,
  sizeVariant = "medium",
  showPrice,
  showMRP,
  showDiscount,
  showName,
  testId,
  isSelected,
  onSelect,
}: ProductCardProps) {
  const hasSalePrice = typeof sale_price === "number" && Number.isFinite(sale_price) && sale_price > 0
  const hasVisibleMrp = Number.isFinite(regular_price) && Number(regular_price) > 0
  // Buy-1-Get-1 is a standalone offer — MRP/discount are not shown alongside it
  // (standard retail practice), so suppress the MRP strike when BOGO is active.
  const isBogoBadge = offerBadgeType === "bogo"
  const hasMrp = showMRP && hasVisibleMrp && !isBogoBadge
  const resolvedStyle = pricingContainerStyle === "global"
    ? "clean"
    : pricingContainerStyle === "retail_split"
      ? "mrp_sale_save"
    : pricingContainerStyle ?? "clean"
  const customPriceStyleBadge = resolvedStyle === "custom" && !isBogoBadge

  // Offer badge content — two lines for the circular retail badge.
  const offerBadgeLabel = showDiscount
    ? getOfferBadgeLabel({
        sale_price,
        regular_price,
        badge_type: customPriceStyleBadge ? "custom" : offerBadgeType,
        custom_offer_text: customOfferText,
      })
    : null
  type OfferBadgeParts = { top: string; bottom: string; single?: string }
  const offerBadge: OfferBadgeParts | null = (() => {
    if (!offerBadgeLabel) return null
    if (offerBadgeType === "custom" || customPriceStyleBadge) return { top: "", bottom: "", single: offerBadgeLabel }
    if (offerBadgeType === "percentage") {
      const [top, bottom] = offerBadgeLabel.split(" ")
      return { top, bottom: bottom ?? "OFF" }
    }
    const [top, ...rest] = offerBadgeLabel.split(" ")
    return { top, bottom: rest.join(" ") }
  })()
  // SAVE defaults to green; other untouched offer badges default to purple.
  // Any non-default user-picked colour still wins.
  const offerBadgeBg =
    discountBadgeBg && discountBadgeBg !== SAVE_BADGE_DEFAULT
      ? discountBadgeBg
      : offerBadgeType === "save"
        ? SAVE_BADGE_DEFAULT
        : PERCENT_BADGE_DEFAULT
  // Mixed layouts (mosaic/hero) scale a card's price/name/badge by its size bucket
  // so larger cells read as bigger feature cards and small cells stay compact.
  const variant = VARIANT_SCALE[sizeVariant] ?? VARIANT_SCALE.medium
  const priceScale = (1 + (priceBadgeSize + pricingContainerSize) / 200) * variant.price
  const mrpScale = (1 + mrpBadgeSize / 100) * variant.mrp
  const badgeScale = (1 + offerBadgeSize / 100) * variant.badge
  const nameFontSize = Math.max(10, 12 * (1 + productNameFontSize / 100) * variant.name)
  const effectiveImageScale = Number.isFinite(imageScale) && imageScale > 0 ? imageScale : 1
  const clampOffset = (value: number) => Math.min(50, Math.max(-50, Number.isFinite(value) ? value : 0))
  const imageOffsetXPct = clampOffset(imageOffsetX)
  const imageOffsetYPct = clampOffset(imageOffsetY)
  const imageObjectPosition = "center"
  const imageTransform = `translate(${imageOffsetXPct}%, ${imageOffsetYPct}%) scale(${effectiveImageScale})`
  const compact = resolvedStyle === "minimal"
  const isModernChevron = resolvedStyle === "modern_chevron"
  const cardBg = cardTransparent ? "transparent" : cardBackground
  const visualCardRadius = resolveProductCardRadius(cardRadius)
  const nameStripBg = productNameBackground?.trim() ? productNameBackground : "transparent"
  const NAME_STRIP_HEIGHT = 32 // px; reserved at bottom of card so image area never shrinks when price toggles. 32 is enough for a 2-line product name at 12px font (1.1 line-height = 26px) plus 6px padding — anything taller starts eating into the image area on narrow grid cards.
  const priceStackTop = PRICE_STACK_TOP_BY_VARIANT[sizeVariant] ?? PRICE_STACK_TOP_BY_VARIANT.medium
  const showNameStrip = showName && Boolean(name)
  const pricePosition = priceBlockPosition ? clampPriceBlockPosition(priceBlockPosition) : null
  const priceBlockStyle = !pricePosition
    ? isModernChevron
      ? ({ left: 0, top: 0 } as const)
      : ({ left: 4, top: priceStackTop } as const)
    : ({
        left: `${pricePosition.x}%`,
        top: `${pricePosition.y}%`,
        transform: `translate(-${pricePosition.x}%, -${pricePosition.y}%)`,
      } as const)
  const offerBadgePosition = offerBadgeBlockPosition ? clampOfferBadgeBlockPosition(offerBadgeBlockPosition) : null
  const offerBadgePositionStyle = (defaultInset: number) =>
    offerBadgePosition
      ? ({
          left: `${offerBadgePosition.x}%`,
          top: `${offerBadgePosition.y}%`,
          right: "auto",
          transform: `translate(-${offerBadgePosition.x}%, -${offerBadgePosition.y}%) scale(${badgeScale})`,
          transformOrigin: "top right",
        } as const)
      : ({
          right: defaultInset,
          top: defaultInset,
          transform: `scale(${badgeScale})`,
          transformOrigin: "top right",
        } as const)

  // Yellow MRP tab that visually attaches on top of the red price block.
  function renderMrpTab() {
    const tabStyle = {
      background: mrpBadgeColor,
      color: MRP_BADGE_TEXT,
      borderRadius: "3px 3px 0 0",
      // Thin dark outline + stronger shadow so the yellow tab stays readable against busy
      // product images and reads as distinct from the red price block below it.
      border: "1px solid rgba(17,24,39,0.35)",
      boxShadow: "0 1px 3px rgba(0,0,0,0.22)",
      padding: "1px 4px",
      maxWidth: 52,
      transform: `scale(${mrpScale})`,
      transformOrigin: "left bottom" as const,
    }
    if (hasMrp) {
      return (
        <span className="inline-flex items-baseline gap-0.5 leading-none" style={tabStyle}>
          <span className="text-[7px] font-black leading-none">MRP</span>
          <span className="text-[9px] font-black leading-none line-through">{formatInr(regular_price)}</span>
        </span>
      )
    }
    return null
  }

  function renderPriceStrip() {
    if (!showPrice) return null
    if (isModernChevron) {
      const tightChevron = sizeVariant === "small" || sizeVariant === "tall"
      const priceFontSize = tightChevron ? "13px" : "clamp(15px, 1.35vw, 21px)"
      const mrpMinWidth = tightChevron ? 28 : 34
      const chevronPaddingRight = tightChevron ? 16 : 18
      const priceMinWidth = tightChevron ? 48 : 76
      const priceContent = hasSalePrice ? formatInr(sale_price) : "₹—"
      const chevronOffset =
        MODERN_CHEVRON_CORNER_NUDGE === 0
          ? "translate(0px, 0px)"
          : `translate(-${MODERN_CHEVRON_CORNER_NUDGE}px, -${MODERN_CHEVRON_CORNER_NUDGE}px)`

      return (
        <div
          data-testid="price-strip"
          data-price-style="modern_chevron"
          className="inline-flex flex-row items-stretch leading-none"
          style={{ transform: `${chevronOffset} scale(${priceScale * MODERN_CHEVRON_SIZE})`, transformOrigin: "left top" }}
        >
          {hasMrp ? (
            <div
              data-testid="modern-chevron-mrp"
              className="flex flex-col items-center justify-center gap-0 px-1.5 py-0.5 text-white shadow-sm"
              style={{
                background: MODERN_CHEVRON_MRP_BG,
                borderRadius: 0,
                minWidth: mrpMinWidth,
                paddingLeft: tightChevron ? 4 : 6,
                paddingRight: tightChevron ? 4 : 6,
              }}
            >
              <span className="text-[7px] font-black uppercase leading-none">MRP</span>
              <span className="text-[9px] font-black leading-none line-through">{formatInr(regular_price)}</span>
            </div>
          ) : null}
          <div
            data-testid="modern-chevron-price"
            className="flex items-center justify-center py-0.5 pl-2 pr-3 font-black leading-none text-white shadow-sm"
            style={{
              background: MODERN_CHEVRON_PRICE_BG,
              color: "#FFFFFF",
              borderRadius: "0 4px 4px 0",
              clipPath: hasMrp ? "polygon(0 0, calc(100% - 6px) 0, 100% 50%, calc(100% - 6px) 100%, 0 100%)" : undefined,
              minWidth: priceMinWidth,
              paddingLeft: tightChevron ? 6 : 8,
              paddingRight: chevronPaddingRight,
            }}
          >
            <span data-testid="price" className="whitespace-nowrap font-black leading-none" style={{ fontSize: priceFontSize }}>
              {priceContent}
            </span>
          </div>
        </div>
      )
    }

    const mrpTab = renderMrpTab()
    const priceFontSize = compact ? "13px" : "clamp(13px, 1.25vw, 19px)"
    // Square the price block's top-left corner only when a yellow MRP tab sits above it.
    const priceRadius = mrpTab ? "0 4px 4px 4px" : "4px"
    const priceBg = resolvedStyle === "minimal" ? "#2D3340" : badgeColor

    const priceContent = hasSalePrice ? (
      <div
        className="inline-flex flex-col items-start"
        style={{ background: priceBg, color: priceBadgeText, borderRadius: priceRadius, padding: "2px 5px", minWidth: 44, boxShadow: "0 2px 6px rgba(0,0,0,0.13)" }}
      >
        <span data-testid="price" className="whitespace-nowrap font-black leading-none" style={{ fontSize: priceFontSize }}>
          {formatInr(sale_price)}
        </span>
        {unit ? (
          <span className={cn("mt-0.5 max-w-full truncate text-[9px] font-extrabold leading-none opacity-95", language === "en" && "uppercase")}>
            /{unit}
          </span>
        ) : null}
      </div>
    ) : (
      // Editor-only placeholder price block. Exports hide [data-editor-only].
      <div
        data-editor-only="true"
        className="inline-flex items-start font-black leading-none"
        style={{ background: priceBg, color: priceBadgeText, borderRadius: priceRadius, padding: "2px 5px", minWidth: 44, boxShadow: "0 2px 6px rgba(0,0,0,0.13)", fontSize: priceFontSize }}
      >
        ₹—
      </div>
    )

    return (
      <div data-testid="price-strip" className="inline-flex flex-col items-start leading-none" style={{ transform: `scale(${priceScale})`, transformOrigin: "left top" }}>
        {mrpTab}
        {priceContent}
      </div>
    )
  }

  function renderOfferBadge() {
    if (!showDiscount) return null
    // Buy-1-Get-1 renders as a bold purple pill (FlyerWorks style), not the round
    // savings badge — it carries fixed multi-word text and needs a wider shape.
    if (isBogoBadge) {
      return (
        <div
          data-testid="offer-badge"
          data-offer-badge="bogo"
          className="absolute right-2 top-2 z-30 flex h-[18px] flex-row items-center justify-center whitespace-nowrap rounded-full border-2 border-white px-1.5 py-0.5 text-center text-[7px] font-black uppercase leading-none text-white"
          style={{
            background: offerBadgeBg,
            maxWidth: "calc(100% - 8px)",
            boxShadow: "0 2px 6px rgba(0,0,0,0.28)",
            ...offerBadgePositionStyle(6),
          }}
        >
          <span className="tracking-tight">BUY 1 GET 1 FREE</span>
        </div>
      )
    }
    const tightModernBadge = isModernChevron && (sizeVariant === "small" || sizeVariant === "tall")
    // Plain SAVE / % OFF badge a touch larger + bolder to read like reference flyers.
    const dim = tightModernBadge ? 30 : isModernChevron ? 34 : compact ? 30 : 36
    const badgeInset = tightModernBadge ? 2 : isModernChevron ? 4 : 8
    const badge = offerBadge
    if (!badge) return null
    return (
      <div
        data-testid="offer-badge"
        className="absolute right-2 top-2 z-30 flex flex-col items-center justify-center rounded-full text-center font-black uppercase text-white"
        style={{
          background: offerBadgeBg,
          width: dim,
          height: dim,
          lineHeight: 0.9,
          border: "1.5px solid rgba(255,255,255,0.9)",
          boxShadow: "0 2px 6px rgba(0,0,0,0.28)",
          ...offerBadgePositionStyle(badgeInset),
        }}
      >
        {badge.single ? (
          <span className="px-1 text-[9px]">{badge.single}</span>
        ) : (
          <>
            <span className="text-[10px]">{badge.top}</span>
            <span className="text-[8px]">{badge.bottom}</span>
          </>
        )}
      </div>
    )
  }

  return (
    <article
      data-testid={testId}
      data-product-card="true"
      data-product-id={id}
      className={cn(
        // overflow-visible always: the inner image wrapper has its own
        // overflow-hidden so the product image still clips correctly. Keeping
        // the article visible lets the bottom action toolbar (and any badges
        // that extend slightly past the card) render without being cropped on
        // narrow 5-column grids.
        "group relative h-full min-h-0 border transition overflow-visible",
        isSelected && "ring-2 ring-[#ED1648] ring-offset-2"
      )}
      style={{
        background: cardBg,
        borderRadius: visualCardRadius,
        borderColor,
      }}
      onClick={(event) => {
        event.stopPropagation()
        onSelect()
      }}
    >
      {/* Image fills the entire card except the bottom name strip (z-10). Independent of price/MRP/badge state. */}
      <div
        className="absolute inset-x-0 top-0 z-10 flex items-center justify-center overflow-hidden"
        style={{ bottom: showNameStrip ? NAME_STRIP_HEIGHT : 0 }}
      >
        <SafeProductImage
          src={image_url}
          alt={name}
          fallbackName={name}
          className="h-full max-h-full w-full max-w-full object-contain transition-transform"
          style={{ transform: imageTransform, objectPosition: imageObjectPosition }}
        />
      </div>

      {/* Price + MRP layer (z-30): floating tag over the image, top-left. pointer-events-none so the
          hover edit overlay (z-40) is never blocked. Never shrinks the image area. */}
      <div data-testid="price-block" className={cn("pointer-events-none absolute z-30", isModernChevron ? "max-w-[86%]" : "max-w-[72%]")} style={priceBlockStyle}>{renderPriceStrip()}</div>

      {/* Offer badge layer (z-30): absolute top-right, non-blocking. */}
      <div className="pointer-events-none">{renderOfferBadge()}</div>

      {/* Name strip: absolute bottom. Padding tightened to py-0.5 so the 32px
         strip can hold a 2-line product name at 12px font without overflowing
         and without claiming more vertical space than necessary. */}
      {showNameStrip ? (
        <div
          className="absolute inset-x-0 bottom-0 z-20 grid place-items-center px-1.5 py-0.5 text-center"
          style={{ minHeight: NAME_STRIP_HEIGHT, background: nameStripBg }}
        >
          <div
            data-testid="product-name"
            className="line-clamp-2 font-extrabold"
            style={{
              fontFamily: "var(--font-geist-sans), var(--font-devanagari), system-ui, sans-serif",
              fontSize: nameFontSize,
              fontWeight: 800,
              lineHeight: 1.1,
              maxHeight: 28,
              overflow: "hidden",
              color: productNameTextColor,
            }}
          >
            {name}
          </div>
        </div>
      ) : null}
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
    prev.priceBadgeText === next.priceBadgeText &&
    prev.mrpBadgeColor === next.mrpBadgeColor &&
    prev.discountBadgeBg === next.discountBadgeBg &&
    prev.borderColor === next.borderColor &&
    prev.cardBackground === next.cardBackground &&
    prev.productNameBackground === next.productNameBackground &&
    prev.productNameTextColor === next.productNameTextColor &&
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
    prev.priceBlockPosition?.x === next.priceBlockPosition?.x &&
    prev.priceBlockPosition?.y === next.priceBlockPosition?.y &&
    prev.offerBadgeBlockPosition?.x === next.offerBadgeBlockPosition?.x &&
    prev.offerBadgeBlockPosition?.y === next.offerBadgeBlockPosition?.y &&
    prev.productNameFontSize === next.productNameFontSize &&
    prev.sizeVariant === next.sizeVariant &&
    prev.showPrice === next.showPrice &&
    prev.showMRP === next.showMRP &&
    prev.showDiscount === next.showDiscount &&
    prev.showName === next.showName &&
    prev.testId === next.testId &&
    prev.isSelected === next.isSelected
  )
}

export const ProductCard = memo(ProductCardComponent, areProductCardPropsEqual)
