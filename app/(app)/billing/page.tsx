"use client"

import { useEffect, useState } from "react"
import { AlertTriangle, Check, X } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

type PlanId = "starter" | "growth" | "pro"

interface CreditsResponse {
  plan: PlanId
  creditsUsed: number
  creditsRemaining: number | null
  canExport: boolean
  watermark: boolean
  planExpiresAt: string | null
}

const DAY_MS = 24 * 60 * 60 * 1000

// Manual upgrade flow: WhatsApp link until Razorpay domain issue is resolved.
// TODO(billing): swap this for a Razorpay checkout call once the merchant
// domain is whitelisted. Replace the number with the real billing WhatsApp.
const BILLING_WHATSAPP_NUMBER = "916354763411"

function buildUpgradeLink(planName: string, periodLabel: string) {
  const text = encodeURIComponent(`I want to upgrade to ${planName} plan (${periodLabel})`)
  return `https://wa.me/${BILLING_WHATSAPP_NUMBER}?text=${text}`
}

type PeriodKey = "monthly" | "quarterly" | "half_yearly" | "annual"

interface Period {
  key: PeriodKey
  label: string
  months: number
  discountLabel: string | null
  savingSuffix: string
}

const PERIODS: Period[] = [
  { key: "monthly", label: "Monthly", months: 1, discountLabel: null, savingSuffix: "" },
  { key: "quarterly", label: "3 months", months: 3, discountLabel: "−20%", savingSuffix: "over 3 months" },
  { key: "half_yearly", label: "6 months", months: 6, discountLabel: "−40%", savingSuffix: "over 6 months" },
  { key: "annual", label: "12 months", months: 12, discountLabel: "−50%", savingSuffix: "/year" },
]

interface PriceCell {
  perMonth: number
  total: number
}

interface Feature {
  text: string
  included: boolean
}

interface Plan {
  id: PlanId
  name: string
  tagline: string
  prices: Record<PeriodKey, PriceCell>
  features: Feature[]
  cta: string
  ctaDisabled?: boolean
  highlight?: boolean
  badge?: string
}

const PLANS: Plan[] = [
  {
    id: "starter",
    name: "Starter",
    tagline: "Free forever — try every template at no cost.",
    prices: {
      monthly: { perMonth: 0, total: 0 },
      quarterly: { perMonth: 0, total: 0 },
      half_yearly: { perMonth: 0, total: 0 },
      annual: { perMonth: 0, total: 0 },
    },
    features: [
      { text: "1 flyer per month", included: true },
      { text: "All templates (preview only)", included: true },
      { text: "Watermark on export", included: true },
      { text: "WhatsApp share", included: false },
      { text: "No watermark", included: false },
    ],
    cta: "Get started free",
    ctaDisabled: true,
  },
  {
    id: "growth",
    name: "Growth",
    tagline: "Everything an active store needs to print and share weekly.",
    prices: {
      monthly: { perMonth: 999, total: 999 },
      quarterly: { perMonth: 799, total: 2397 },
      half_yearly: { perMonth: 599, total: 3594 },
      annual: { perMonth: 499, total: 5999 },
    },
    features: [
      { text: "10 flyers per month", included: true },
      { text: "No watermark", included: true },
      { text: "WhatsApp & print ready", included: true },
      { text: "All templates", included: true },
      { text: "Extra flyers at ₹49 each", included: true },
    ],
    cta: "Start creating",
    highlight: true,
    badge: "Most popular",
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "Built for chains and busy stores running daily promos.",
    prices: {
      monthly: { perMonth: 1999, total: 1999 },
      quarterly: { perMonth: 1599, total: 4797 },
      half_yearly: { perMonth: 1199, total: 7194 },
      annual: { perMonth: 916, total: 10999 },
    },
    features: [
      { text: "Unlimited flyers", included: true },
      { text: "No watermark", included: true },
      { text: "WhatsApp & print ready", included: true },
      { text: "Shelf tags", included: true },
      { text: "Priority support", included: true },
    ],
    cta: "Go Pro",
  },
]

function formatInr(value: number) {
  return `₹${value.toLocaleString("en-IN")}`
}

function getSavings(plan: Plan, period: Period) {
  if (period.key === "monthly" || plan.id === "starter") return 0
  const baseline = plan.prices.monthly.perMonth * period.months
  const total = plan.prices[period.key].total
  return Math.max(0, baseline - total)
}

function formatExpiryDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" })
}

export default function BillingPage() {
  const [period, setPeriod] = useState<PeriodKey>("annual")
  const [credits, setCredits] = useState<CreditsResponse | null>(null)
  const activePeriod = PERIODS.find((p) => p.key === period) ?? PERIODS[0]

  useEffect(() => {
    let cancelled = false
    fetch("/api/credits/check")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled || !data) return
        setCredits(data as CreditsResponse)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const currentPlan = credits?.plan ?? null
  const expiresInDays = credits?.planExpiresAt
    ? Math.ceil((new Date(credits.planExpiresAt).getTime() - Date.now()) / DAY_MS)
    : null
  const expiryLabel = credits?.planExpiresAt ? formatExpiryDate(credits.planExpiresAt) : null
  const showExpiryNotice = expiresInDays !== null && expiresInDays >= 0 && expiresInDays <= 7 && expiryLabel

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-4xl font-black">Pick a plan</h1>
        <p className="text-sm text-muted-foreground">
          Pay monthly or save up to 50% with a longer term. Cancel anytime.
        </p>
      </div>

      {showExpiryNotice ? (
        <div className="mt-6 flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="size-5 shrink-0" aria-hidden />
          <p className="font-semibold">
            Your plan expires on {expiryLabel} — renew to keep access.
          </p>
        </div>
      ) : null}

      <div className="mt-8 flex justify-center">
        <div role="tablist" aria-label="Billing period" className="flex flex-wrap gap-2 rounded-full border bg-card p-1">
          {PERIODS.map((p) => {
            const active = p.key === period
            return (
              <button
                key={p.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPeriod(p.key)}
                className={cn(
                  "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition",
                  active
                    ? "bg-foreground text-background shadow"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {p.label}
                {p.discountLabel ? (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-black",
                      active ? "bg-background/20 text-background" : "bg-emerald-100 text-emerald-700"
                    )}
                  >
                    {p.discountLabel}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
        {PLANS.map((plan) => {
          const price = plan.prices[period]
          const savings = getSavings(plan, activePeriod)
          const showStrikethrough = period !== "monthly" && plan.id !== "starter"
          const isFree = plan.id === "starter"
          const isCurrent = currentPlan === plan.id
          const ringClass = isCurrent
            ? "ring-2 ring-emerald-500"
            : plan.highlight
              ? "ring-2 ring-[#ED1648]"
              : ""
          const topBadgeText = isCurrent ? "Your current plan" : plan.badge
          const topBadgeClass = isCurrent ? "bg-emerald-600 text-white" : "bg-[#ED1648] text-white"
          const showGrowthUsage = plan.id === "growth" && isCurrent && credits

          return (
            <Card
              key={plan.id}
              className={cn(
                "relative h-full",
                (plan.highlight || isCurrent) && "overflow-visible pt-6",
                ringClass
              )}
            >
              {topBadgeText ? (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className={cn("px-3", topBadgeClass)}>{topBadgeText}</Badge>
                </div>
              ) : null}

              <CardContent className="flex h-full flex-col gap-5 p-6">
                <div className="flex flex-col gap-1">
                  <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{plan.name}</div>
                  <p className="text-sm text-muted-foreground">{plan.tagline}</p>
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-4xl font-black">
                      {isFree ? "Free" : formatInr(price.perMonth)}
                    </span>
                    {!isFree ? (
                      <span className="text-sm font-semibold text-muted-foreground">/month</span>
                    ) : null}
                    {showStrikethrough ? (
                      <span className="text-sm font-semibold text-[#ED1648]/60 line-through">
                        {formatInr(plan.prices.monthly.perMonth)}
                      </span>
                    ) : null}
                  </div>

                  {!isFree && period !== "monthly" ? (
                    <div className="text-xs font-semibold text-muted-foreground">
                      Billed {formatInr(price.total)} total
                    </div>
                  ) : null}

                  {savings > 0 ? (
                    <div className="mt-1 text-sm font-black text-foreground">
                      Save {formatInr(savings)} {activePeriod.savingSuffix}
                    </div>
                  ) : null}

                  {showGrowthUsage ? (
                    <div className="mt-2 rounded-md bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                      {credits!.creditsUsed} of 10 flyers used this month
                    </div>
                  ) : null}
                </div>

                <ul className="flex flex-1 flex-col gap-2">
                  {plan.features.map((feature) => (
                    <li key={feature.text} className="flex items-start gap-2 text-sm">
                      {feature.included ? (
                        <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
                      ) : (
                        <X className="mt-0.5 size-4 shrink-0 text-[#ED1648]" aria-hidden />
                      )}
                      <span className={cn(!feature.included && "text-muted-foreground")}>
                        {feature.text}
                      </span>
                    </li>
                  ))}
                </ul>

                {plan.ctaDisabled || isCurrent || plan.id === "starter" ? (
                  <Button
                    type="button"
                    disabled
                    variant="outline"
                    className="w-full"
                  >
                    {isCurrent ? "Current plan" : plan.cta}
                  </Button>
                ) : (
                  <a
                    href={buildUpgradeLink(plan.name, activePeriod.label)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      "inline-flex h-9 w-full items-center justify-center rounded-md px-4 text-sm font-semibold shadow-sm transition",
                      plan.highlight
                        ? "bg-[#ED1648] text-white hover:bg-[#c91240]"
                        : "border border-input bg-background text-foreground hover:bg-muted"
                    )}
                  >
                    {plan.cta}
                  </a>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      <p className="mt-8 text-center text-xs text-muted-foreground">
        Prices in INR. GST extra where applicable. Switch or cancel anytime.
      </p>
    </div>
  )
}
