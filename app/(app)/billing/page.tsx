"use client"

import { useEffect, useId, useState } from "react"
import { Check, X } from "lucide-react"
import { motion, AnimatePresence } from "motion/react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { setLocalDemoPlan, useLocalEntitlements, type PlanId } from "@/lib/billing/entitlements"
import { cn } from "@/lib/utils"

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
  { key: "quarterly", label: "3 months", months: 3, discountLabel: "-20%", savingSuffix: "over 3 months" },
  { key: "half_yearly", label: "6 months", months: 6, discountLabel: "-40%", savingSuffix: "over 6 months" },
  { key: "annual", label: "12 months", months: 12, discountLabel: "-50%", savingSuffix: "/year" },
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
    tagline: "Free forever - try the editor at no cost.",
    prices: {
      monthly: { perMonth: 0, total: 0 },
      quarterly: { perMonth: 0, total: 0 },
      half_yearly: { perMonth: 0, total: 0 },
      annual: { perMonth: 0, total: 0 },
    },
    features: [
      { text: "Create and edit drafts", included: true },
      { text: "Unlimited watermarked exports", included: true },
      { text: "Watermark on preview and export", included: true },
      { text: "Watermarked WhatsApp sharing", included: true },
      { text: "Clean PNG/PDF export locked", included: false },
    ],
    cta: "Current free plan",
    ctaDisabled: true,
  },
  {
    id: "growth",
    name: "Growth",
    tagline: "For stores sharing clean flyers every week.",
    prices: {
      monthly: { perMonth: 999, total: 999 },
      quarterly: { perMonth: 799, total: 2397 },
      half_yearly: { perMonth: 599, total: 3594 },
      annual: { perMonth: 499, total: 5999 },
    },
    features: [
      { text: "10 clean exports per month", included: true },
      { text: "No watermark", included: true },
      { text: "PNG/PDF export", included: true },
      { text: "WhatsApp-ready sharing", included: true },
      { text: "All supermarket flyer templates", included: true },
    ],
    cta: "Payment not connected",
    highlight: true,
    badge: "Most popular",
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "For busy stores running daily promotions.",
    prices: {
      monthly: { perMonth: 1999, total: 1999 },
      quarterly: { perMonth: 1599, total: 4797 },
      half_yearly: { perMonth: 1199, total: 7194 },
      annual: { perMonth: 916, total: 10999 },
    },
    features: [
      { text: "Unlimited clean exports", included: true },
      { text: "No watermark", included: true },
      { text: "PNG/PDF export", included: true },
      { text: "WhatsApp-ready sharing", included: true },
      { text: "Priority support", included: true },
    ],
    cta: "Payment not connected",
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

function useShowDemoSwitcher() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    setShow(["localhost", "127.0.0.1", "::1"].includes(window.location.hostname))
  }, [])

  return show
}

export default function BillingPage() {
  const [period, setPeriod] = useState<PeriodKey>("monthly")
  const { state, entitlements } = useLocalEntitlements()
  const showDemoSwitcher = useShowDemoSwitcher()
  const activePeriod = PERIODS.find((p) => p.key === period) ?? PERIODS[0]
  const currentPlan = entitlements.plan

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-4xl font-black">Pick a plan</h1>
        <p className="text-sm text-muted-foreground">
          Visual pricing preview only. Payment and subscription collection are not connected yet.
        </p>
      </div>

      {showDemoSwitcher ? (
        <div className="mx-auto mt-6 max-w-xl rounded-xl border border-dashed border-border bg-muted/50 p-6 text-center shadow-sm">
          <div className="text-sm font-black text-foreground">Demo plan switcher - payment not connected</div>
          <p className="mt-1 text-xs text-muted-foreground">Use this for local QA of watermark and export limits.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {(["starter", "growth", "pro"] as PlanId[]).map((plan) => (
              <Button
                key={plan}
                type="button"
                size="sm"
                variant={state.plan === plan ? "default" : "outline"}
                className={cn("rounded-full", state.plan === plan && "shadow-md")}
                data-testid={`demo-plan-${plan}`}
                onClick={() => setLocalDemoPlan(plan)}
              >
                {plan[0].toUpperCase() + plan.slice(1)}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-8 flex justify-center">
        <div role="tablist" aria-label="Billing period" className="relative flex flex-wrap gap-2 rounded-full border border-border bg-muted/30 p-1.5 shadow-sm">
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
                  "relative flex items-center gap-2 rounded-full px-5 py-2 text-sm font-bold transition-colors duration-200 z-10",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="billing-period-pill"
                    className="absolute inset-0 rounded-full bg-background shadow-sm ring-1 ring-border"
                    transition={{ type: "spring", stiffness: 380, damping: 36 }}
                  />
                )}
                <span className="relative z-10">{p.label}</span>
                {p.discountLabel ? (
                  <span className={cn("relative z-10 rounded-full px-2 py-0.5 text-[10px] font-black transition-colors duration-300", active ? "bg-primary/10 text-primary" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-400")}>
                    {p.discountLabel}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
      </div>

      <motion.div
        className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3"
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-60px" }}
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.12 } } }}
      >
        {PLANS.map((plan) => {
          const price = plan.prices[period]
          const savings = getSavings(plan, activePeriod)
          const showStrikethrough = period !== "monthly" && plan.id !== "starter"
          const isFree = plan.id === "starter"
          const isCurrent = currentPlan === plan.id
          const ringClass = isCurrent ? "ring-2 ring-emerald-500" : plan.highlight ? "ring-2 ring-primary" : ""
          const topBadgeText = isCurrent ? "Demo current plan" : plan.badge
          const topBadgeClass = isCurrent ? "bg-emerald-600 text-white" : "bg-primary text-primary-foreground"
          const showGrowthUsage = plan.id === "growth" && isCurrent

          return (
            <motion.div
              key={plan.id}
              variants={{
                hidden: { opacity: 0, y: 32, scale: 0.97 },
                show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
              }}
              whileHover={{ y: -6, transition: { duration: 0.25 } }}
              className="h-full"
            >
              <Card className={cn("relative h-full transition-shadow duration-300 hover:shadow-2xl bg-card border-border", (plan.highlight || isCurrent) && "overflow-visible pt-6", ringClass)}>
                {topBadgeText ? (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className={cn("px-3 shadow-sm", topBadgeClass)}>{topBadgeText}</Badge>
                  </div>
                ) : null}

                <CardContent className="flex h-full flex-col gap-5 p-6">
                  <div className="flex flex-col gap-1">
                    <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{plan.name}</div>
                    <p className="text-sm text-muted-foreground">{plan.tagline}</p>
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <AnimatePresence mode="wait">
                        <motion.span
                          key={`${plan.id}-${period}`}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="text-4xl font-black"
                        >
                          {isFree ? "Free" : formatInr(price.perMonth)}
                        </motion.span>
                      </AnimatePresence>
                      {!isFree ? <span className="text-sm font-semibold text-muted-foreground">/month</span> : null}
                      {showStrikethrough ? (
                        <span className="text-sm font-semibold text-primary/60 line-through">{formatInr(plan.prices.monthly.perMonth)}</span>
                      ) : null}
                    </div>

                    {!isFree && period !== "monthly" ? (
                      <div className="text-xs font-semibold text-muted-foreground">
                        Visual pricing preview: {formatInr(price.total)} for {activePeriod.label}
                      </div>
                    ) : null}

                    {savings > 0 ? (
                      <div className="mt-1 text-sm font-black text-foreground">
                        Save {formatInr(savings)} {activePeriod.savingSuffix}
                      </div>
                    ) : null}

                    {showGrowthUsage ? (
                      <div className="mt-2 rounded-md bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                        {state.clean_exports_used} of 10 clean exports used this month
                      </div>
                    ) : null}
                  </div>

                  <ul className="flex flex-1 flex-col gap-2">
                    {plan.features.map((feature, fi) => (
                      <motion.li
                        key={feature.text}
                        initial={{ opacity: 0, x: -8 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        transition={{ delay: fi * 0.06, duration: 0.28 }}
                        viewport={{ once: true }}
                        className="flex items-start gap-2 text-sm"
                      >
                        {feature.included ? (
                          <Check className="mt-0.5 size-4 shrink-0 text-emerald-500 dark:text-emerald-400" aria-hidden />
                        ) : (
                          <X className="mt-0.5 size-4 shrink-0 text-muted-foreground/40" aria-hidden />
                        )}
                        <span className={cn(!feature.included && "text-muted-foreground")}>{feature.text}</span>
                      </motion.li>
                    ))}
                  </ul>

                  <Button type="button" disabled variant={isCurrent ? "default" : "outline"} className="w-full">
                    {isCurrent ? "Current demo plan" : plan.cta}
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          )
        })}
      </motion.div>

      <p className="mt-8 text-center text-xs text-muted-foreground">
        Entitlements are plan-based: Starter is watermarked, Growth has 10 clean exports/month, and Pro has unlimited clean exports.
      </p>
    </div>
  )
}
