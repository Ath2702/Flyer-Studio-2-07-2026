import { formatMoney } from "@/lib/currency"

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
  type: "percentage" | "save" | "custom",
  regularPrice?: number | null,
  salePrice?: number | null,
  currency = "INR",
  customText?: string
) {
  if (type === "custom") {
    return customText?.trim() || "SPECIAL OFFER"
  }

  const discount = calculateDiscount(regularPrice, salePrice)
  if (type === "save") {
    return discount.saveAmount > 0 ? `SAVE ${formatMoney(discount.saveAmount, currency)}` : "BEST PRICE"
  }

  return discount.percentage > 0 ? `${discount.percentage}% OFF` : "TODAY DEAL"
}
