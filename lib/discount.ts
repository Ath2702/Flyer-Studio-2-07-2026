import { formatMoney } from "@/lib/currency"
import type { OfferBadgeType, PriceTagStyle, PricingSettings, Product, ProductState } from "@/lib/types"

export const DEFAULT_PRICING_SETTINGS: PricingSettings = {
  show_price: true,
  show_mrp: true,
  show_offer_badge: true,
  offer_badge_type: "save",
  price_tag_style: "clean",
  price_position: "top-left",
  mrp_position: "left_block",
  offer_badge_position: "top-right",
  price_badge_color: "#ED1648",
  mrp_badge_color: "#F97316",
  offer_badge_color: "#15803D",
  lock_price_positions: true,
  price_badge_size: 0,
  mrp_badge_size: 0,
  offer_badge_size: 0,
}

type LegacyPricingGrid = {
  showMRP?: boolean
  showDiscount?: boolean
  priceBadgeStyle?: string
  priceBadgeColor?: string
  discountBadgeBg?: string
  priceBadgeSize?: number
}

type ProductPricingInput = Pick<Product, "regular_price" | "sale_price"> & Partial<Pick<Product, "id" | "name">>

function normalizeOfferBadgeType(type?: OfferBadgeType | null): OfferBadgeType {
  return type ?? DEFAULT_PRICING_SETTINGS.offer_badge_type
}

function normalizePriceTagStyle(
  style?: PriceTagStyle | ProductState["pricing_container_style"] | ProductState["pricing_container"]["style_override"] | null
): PriceTagStyle {
  if (!style || style === "global" || style === "default") return "clean"
  if (style === "retail_split" || style === "strikethrough-stack") return "mrp_sale_save"
  if (style === "compact-pill" || style === "pill" || style === "box" || style === "boxed" || style === "floating-badge") return "classic_red"
  if (style === "minimal") return "minimal"
  return style
}

export function normalizePricingSettings(settings?: Partial<PricingSettings> | null, legacyGrid?: LegacyPricingGrid): PricingSettings {
  return {
    ...DEFAULT_PRICING_SETTINGS,
    ...settings,
    show_mrp: settings?.show_mrp ?? legacyGrid?.showMRP ?? DEFAULT_PRICING_SETTINGS.show_mrp,
    show_offer_badge: settings?.show_offer_badge ?? legacyGrid?.showDiscount ?? DEFAULT_PRICING_SETTINGS.show_offer_badge,
    offer_badge_type: normalizeOfferBadgeType(settings?.offer_badge_type),
    price_tag_style: normalizePriceTagStyle(settings?.price_tag_style ?? (legacyGrid?.priceBadgeStyle === "classic_price_badge" ? "classic_red" : undefined)),
    price_badge_color: settings?.price_badge_color ?? legacyGrid?.priceBadgeColor ?? DEFAULT_PRICING_SETTINGS.price_badge_color,
    offer_badge_color: settings?.offer_badge_color ?? legacyGrid?.discountBadgeBg ?? DEFAULT_PRICING_SETTINGS.offer_badge_color,
    price_badge_size: settings?.price_badge_size ?? legacyGrid?.priceBadgeSize ?? DEFAULT_PRICING_SETTINGS.price_badge_size,
  }
}

export function legacyPriceBadgeStyle(style: PriceTagStyle) {
  return style === "classic_red" ? "classic_price_badge" : "standard_retail"
}

export function formatInr(value?: number | null) {
  const amount = Number(value ?? 0)
  return `\u20b9${Number.isInteger(amount) ? amount.toFixed(0) : amount.toFixed(2)}`
}

export function getSaveAmount(regularPrice?: number | null, salePrice?: number | null) {
  if (!regularPrice || !salePrice || regularPrice <= salePrice) return 0
  return Number((regularPrice - salePrice).toFixed(2))
}

export function getDiscountPercent(regularPrice?: number | null, salePrice?: number | null) {
  if (!regularPrice || !salePrice || regularPrice <= salePrice) return 0
  return Math.round((getSaveAmount(regularPrice, salePrice) / regularPrice) * 100)
}

export function calculateDiscount(regularPrice?: number | null, salePrice?: number | null) {
  return {
    percentage: getDiscountPercent(regularPrice, salePrice),
    saveAmount: getSaveAmount(regularPrice, salePrice),
  }
}

export function formatOfferBadge(
  type: "percentage" | "save" | "custom" | "none",
  regularPrice?: number | null,
  salePrice?: number | null,
  currency = "INR",
  customText?: string
) {
  if (type === "none") return ""
  if (type === "custom") {
    return customText?.trim() || "SPECIAL OFFER"
  }

  const discount = calculateDiscount(regularPrice, salePrice)
  if (type === "save") {
    return discount.saveAmount > 0 ? `SAVE ${currency === "INR" ? formatInr(discount.saveAmount) : formatMoney(discount.saveAmount, currency)}` : "BEST PRICE"
  }

  return discount.percentage > 0 ? `${discount.percentage}% OFF` : "TODAY DEAL"
}

export function resolveProductPricingSettings(
  globalSettings?: Partial<PricingSettings> | null,
  state?: Partial<ProductState> | null
): PricingSettings {
  const normalized = normalizePricingSettings(globalSettings)
  if (state?.use_global_pricing !== false) return normalized

  return {
    ...normalized,
    show_price: state.show_price ?? state.visibility?.show_price ?? normalized.show_price,
    show_mrp: state.show_mrp ?? state.visibility?.show_mrp_label ?? normalized.show_mrp,
    show_offer_badge: state.show_offer_badge ?? state.visibility?.show_offer_badge ?? normalized.show_offer_badge,
    offer_badge_type: normalizeOfferBadgeType(state.offer_badge_type ?? state.offer_badge?.type ?? normalized.offer_badge_type),
    custom_offer_text: state.custom_offer_text ?? state.offer_badge?.custom_text ?? normalized.custom_offer_text,
    price_tag_style: normalizePriceTagStyle(state.pricing_container_style ?? state.pricing_container?.style_override ?? normalized.price_tag_style),
    price_badge_color: state.per_product_colors?.price_bg ?? normalized.price_badge_color,
    mrp_badge_color: state.per_product_colors?.mrp_bg ?? normalized.mrp_badge_color,
    offer_badge_color: state.per_product_colors?.badge_bg ?? normalized.offer_badge_color,
    price_badge_size: state.price_badge_size ?? state.pricing_container_size ?? normalized.price_badge_size,
    mrp_badge_size: state.mrp_badge_size ?? normalized.mrp_badge_size,
    offer_badge_size: state.offer_badge_size ?? state.offer_badge?.size_pct ?? normalized.offer_badge_size,
  }
}

export interface ProductPriceValues {
  salePrice: number
  mrp: number
  unit: string
  hasSalePrice: boolean
  hasValidMrp: boolean
  saveAmount: number
  discountPercent: number
}

export function getProductPriceValues(
  product?: Partial<Pick<Product, "sale_price" | "regular_price" | "unit">> | null,
  productState?: Partial<ProductState> | null
): ProductPriceValues {
  const rawSale = Number(productState?.override?.sale_price ?? product?.sale_price ?? 0)
  const rawMrp = Number(productState?.override?.regular_price ?? product?.regular_price ?? 0)
  const salePrice = Number.isFinite(rawSale) && rawSale > 0 ? rawSale : 0
  const mrp = Number.isFinite(rawMrp) && rawMrp > 0 ? rawMrp : 0
  const unit = productState?.override?.unit ?? product?.unit ?? ""

  return {
    salePrice,
    mrp,
    unit,
    hasSalePrice: salePrice > 0,
    hasValidMrp: mrp > 0 && mrp > salePrice,
    saveAmount: getSaveAmount(mrp, salePrice),
    discountPercent: getDiscountPercent(mrp, salePrice),
  }
}

export function productHasValidSavings(product: ProductPricingInput, state?: Partial<ProductState> | null) {
  const regular = state?.override?.regular_price ?? product.regular_price
  const sale = state?.override?.sale_price ?? product.sale_price
  return getSaveAmount(regular, sale) > 0
}

export function getOfferBadgeText(
  product: ProductPricingInput,
  pricingSettings?: Partial<PricingSettings> | null,
  productState?: Partial<ProductState> | null
) {
  const settings = resolveProductPricingSettings(pricingSettings, productState)
  if (!settings.show_offer_badge || settings.offer_badge_type === "none") return null

  if (settings.offer_badge_type === "custom") {
    // Custom text is user-authored, so it can render without MRP — but never
    // fall back to a fake placeholder badge.
    return productState?.custom_offer_text?.trim() || settings.custom_offer_text?.trim() || null
  }

  const regular = productState?.override?.regular_price ?? product.regular_price
  const sale = productState?.override?.sale_price ?? product.sale_price
  const saveAmount = getSaveAmount(regular, sale)
  if (saveAmount <= 0) return null

  if (settings.offer_badge_type === "percentage") {
    return `${getDiscountPercent(regular, sale)}% OFF`
  }

  return `SAVE ${formatInr(saveAmount)}`
}
