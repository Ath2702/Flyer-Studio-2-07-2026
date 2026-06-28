import type { Plan } from "@/lib/plan"

export type BillingPeriodKey = "monthly" | "quarterly" | "half_yearly" | "annual"

export interface BillingPeriod {
  key: BillingPeriodKey
  label: string
  months: number
  savingSuffix: string
}

export interface PriceCell {
  perMonth: number
  total: number
}

export interface BillingFeature {
  text: string
  included: boolean
}

export interface BillingPlan {
  id: Plan
  name: string
  tagline: string
  prices: Record<BillingPeriodKey, PriceCell>
  features: BillingFeature[]
  cta: string
  ctaDisabled?: boolean
  highlight?: boolean
  badge?: string
  annualBadge?: string
  annualDemandBadge?: string
}

export const BILLING_PERIODS: BillingPeriod[] = [
  { key: "monthly", label: "Monthly", months: 1, savingSuffix: "" },
  { key: "quarterly", label: "3 months", months: 3, savingSuffix: "over 3 months" },
  { key: "half_yearly", label: "6 months", months: 6, savingSuffix: "over 6 months" },
  { key: "annual", label: "12 months", months: 12, savingSuffix: "over 12 months" },
]

const GROWTH_PER_MONTH: Record<BillingPeriodKey, number> = {
  monthly: 1499,
  quarterly: 1299,
  half_yearly: 999,
  annual: 899,
}

function periodFor(key: BillingPeriodKey) {
  return BILLING_PERIODS.find((period) => period.key === key) ?? BILLING_PERIODS[0]
}

function priceCell(perMonth: number, periodKey: BillingPeriodKey): PriceCell {
  const period = periodFor(periodKey)
  return {
    perMonth,
    total: perMonth * period.months,
  }
}

function fixedPlanPrices(perMonthByPeriod: Record<BillingPeriodKey, number>): Record<BillingPeriodKey, PriceCell> {
  return {
    monthly: priceCell(perMonthByPeriod.monthly, "monthly"),
    quarterly: priceCell(perMonthByPeriod.quarterly, "quarterly"),
    half_yearly: priceCell(perMonthByPeriod.half_yearly, "half_yearly"),
    annual: priceCell(perMonthByPeriod.annual, "annual"),
  }
}

function fixedTotalPrices(totalByPeriod: Record<BillingPeriodKey, number>): Record<BillingPeriodKey, PriceCell> {
  return {
    monthly: { perMonth: totalByPeriod.monthly, total: totalByPeriod.monthly },
    quarterly: { perMonth: Math.round(totalByPeriod.quarterly / 3), total: totalByPeriod.quarterly },
    half_yearly: { perMonth: Math.round(totalByPeriod.half_yearly / 6), total: totalByPeriod.half_yearly },
    annual: { perMonth: Math.round(totalByPeriod.annual / 12), total: totalByPeriod.annual },
  }
}

export function getPeriodDiscountLabel(periodKey: BillingPeriodKey) {
  if (periodKey === "monthly") return null
  const discount = Math.round((1 - GROWTH_PER_MONTH[periodKey] / GROWTH_PER_MONTH.monthly) * 100)
  return discount > 0 ? `-${discount}%` : null
}

export function getPlanSavings(plan: BillingPlan, periodKey: BillingPeriodKey) {
  if (periodKey === "monthly" || plan.id === "starter") return 0
  const period = periodFor(periodKey)
  const baseline = plan.prices.monthly.perMonth * period.months
  const total = plan.prices[periodKey].total
  return Math.max(0, baseline - total)
}

export const BILLING_PLANS: BillingPlan[] = [
  {
    id: "starter",
    name: "Free",
    tagline: "Start with one editable flyer each month.",
    prices: fixedPlanPrices({
      monthly: 0,
      quarterly: 0,
      half_yearly: 0,
      annual: 0,
    }),
    features: [
      { text: "Edit 1 flyer template per month", included: true },
      { text: "1 watermarked export per month", included: true },
      { text: "Watermark on preview and export", included: true },
      { text: "Watermarked WhatsApp sharing", included: true },
      { text: "Clean PNG/PDF export locked", included: false },
    ],
    cta: "Current plan",
    ctaDisabled: true,
  },
  {
    id: "growth",
    name: "Growth",
    tagline: "For stores sharing clean flyers every week.",
    prices: fixedPlanPrices(GROWTH_PER_MONTH),
    features: [
      { text: "10 clean exports per month", included: true },
      { text: "No watermark", included: true },
      { text: "PNG/PDF export", included: true },
      { text: "WhatsApp-ready sharing", included: true },
      { text: "All supermarket flyer templates", included: true },
      { text: "Limited templates and hero images", included: true },
      { text: "Product image library access", included: true },
    ],
    cta: "Upgrade to Growth",
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "For busy stores running daily promotions.",
    prices: fixedTotalPrices({
      monthly: 2599,
      quarterly: 5999,
      half_yearly: 7999,
      annual: 14999,
    }),
    features: [
      { text: "Everything in Growth", included: true },
      { text: "Unlimited clean exports", included: true },
      { text: "No watermark", included: true },
      { text: "PNG/PDF export", included: true },
      { text: "WhatsApp-ready sharing", included: true },
      { text: "Unlimited templates and hero images", included: true },
      { text: "Priority support", included: true },
    ],
    cta: "Upgrade to Pro",
    annualBadge: "Best value",
    annualDemandBadge: "High demand",
  },
]
