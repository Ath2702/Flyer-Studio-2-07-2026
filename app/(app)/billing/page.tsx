"use client"

import { useState } from "react"
import { Check, X } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  BILLING_PERIODS,
  BILLING_PLANS,
  getPeriodDiscountLabel,
  getPlanSavings,
  type BillingPeriodKey,
  type BillingPlan,
} from "@/lib/billing/plans"
import { useAccountAccess } from "@/lib/billing/account-access"
import { useLocalEntitlements } from "@/lib/billing/entitlements"
import { getStoreProfile } from "@/lib/store-profile"
import { cn } from "@/lib/utils"

function formatInr(value: number) {
  return `Rs. ${value.toLocaleString("en-IN")}`
}

const SUPPORT_WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || "919876543210"

function whatsappHref(message: string) {
  const phone = SUPPORT_WHATSAPP_NUMBER.replace(/\D/g, "") || "919876543210"
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}

function contactForPlan(plan: BillingPlan, periodLabel: string, userEmail: string | null | undefined, storeName: string) {
  const message = `Hi, I want to upgrade to ${plan.name} (${periodLabel}). My email: ${userEmail || "not available"}. Store: ${storeName}.`
  window.location.href = whatsappHref(message)
}

const PLAN_CARD_THEMES: Record<BillingPlan["id"], {
  card: string
  accent: string
  name: string
  check: string
  badge: string
  button: string
  usage: string
}> = {
  starter: {
    card: "border border-emerald-500/45 bg-emerald-50/45 dark:bg-emerald-950/10",
    accent: "bg-emerald-500",
    name: "text-emerald-700 dark:text-emerald-300",
    check: "text-emerald-600",
    badge: "bg-emerald-600 text-white",
    button: "border-emerald-500/50 text-emerald-700 hover:bg-emerald-50",
    usage: "bg-emerald-50 text-emerald-900",
  },
  growth: {
    card: "border border-sky-500/45 bg-sky-50/45 dark:bg-sky-950/10",
    accent: "bg-sky-500",
    name: "text-sky-700 dark:text-sky-300",
    check: "text-sky-600",
    badge: "bg-sky-600 text-white",
    button: "border-sky-500/50 text-sky-700 hover:bg-sky-50",
    usage: "bg-sky-50 text-sky-900",
  },
  pro: {
    card: "border border-[#ED1648]/45 bg-rose-50/45 dark:bg-rose-950/10",
    accent: "bg-[#ED1648]",
    name: "text-[#ED1648]",
    check: "text-[#ED1648]",
    badge: "bg-[#ED1648] text-white",
    button: "border-[#ED1648]/55 text-[#ED1648] hover:bg-rose-50",
    usage: "bg-rose-50 text-rose-950",
  },
}

export default function BillingPage() {
  const [period, setPeriod] = useState<BillingPeriodKey>("monthly")
  const [switchingFree, setSwitchingFree] = useState(false)
  const { state, entitlements, setPlan } = useLocalEntitlements()
  const { access, refresh } = useAccountAccess()
  const activePeriod = BILLING_PERIODS.find((p) => p.key === period) ?? BILLING_PERIODS[0]
  const currentPlan = entitlements.plan
  const storeName = getStoreProfile().name || "My Store"

  async function switchToFree(confirmDowngrade: boolean) {
    if (confirmDowngrade && !window.confirm("Downgrade to Free? Your paid-plan clean export access will end.")) return
    setSwitchingFree(true)
    try {
      const response = await fetch("/api/account/switch-to-free", { method: "POST", cache: "no-store" })
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { error?: string } | null
        toast.error(payload?.error ?? "Could not switch to Free plan.")
        return
      }
      setPlan("starter")
      await refresh()
      toast.success("Switched to Free plan.")
    } catch {
      toast.error("Could not switch to Free plan. Please try again.")
    } finally {
      setSwitchingFree(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl animate-fade-in">
      <div className="flex flex-col gap-2 text-center animate-rise-in">
        <h1 className="text-4xl font-black">Pick a plan</h1>
        <p className="text-sm text-muted-foreground">
          Choose monthly billing or lock a longer term to lower the effective monthly price.
        </p>
      </div>

      <div className="mt-8 flex justify-center">
        <div role="tablist" aria-label="Billing period" className="flex flex-wrap gap-2 rounded-full border bg-card p-1 shadow-sm">
          {BILLING_PERIODS.map((p) => {
            const active = p.key === period
            const discountLabel = getPeriodDiscountLabel(p.key)
            return (
              <button
                key={p.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPeriod(p.key)}
                className={cn(
                  "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition",
                  active ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                )}
              >
                {p.label}
                {discountLabel ? (
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-black", active ? "bg-background/20 text-background" : "bg-emerald-100 text-emerald-700")}>
                    {discountLabel}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
      </div>

      <div className="stagger-reveal mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
        {BILLING_PLANS.map((plan) => {
          const price = plan.prices[period]
          const savings = getPlanSavings(plan, period)
          const showStrikethrough = period !== "monthly" && plan.id !== "starter"
          const isFree = plan.id === "starter"
          const isCurrent = currentPlan === plan.id
          const isTrialExpired = access?.status === "trial_expired"
          const freeCta = isTrialExpired ? "Switch to Free Plan" : currentPlan !== "starter" ? "Downgrade to Free" : "Current plan"
          const freeDisabled = switchingFree || (currentPlan === "starter" && !isTrialExpired)
          const isAnnualPro = plan.id === "pro" && period === "annual"
          const theme = PLAN_CARD_THEMES[plan.id]
          const ringClass = isAnnualPro
            ? "border-[#ED1648] ring-4 ring-amber-300/80 shadow-xl shadow-[#ED1648]/20"
            : isCurrent
              ? "ring-2 ring-emerald-500"
              : ""
          const topBadges = [
            isCurrent ? { text: "Current plan", className: PLAN_CARD_THEMES[currentPlan].badge } : null,
            isAnnualPro && plan.annualBadge ? { text: plan.annualBadge, className: "bg-[#ED1648] text-white" } : null,
            !isAnnualPro && !isCurrent && plan.badge ? { text: plan.badge, className: theme.badge } : null,
          ].filter(Boolean) as Array<{ text: string; className: string }>
          const showGrowthUsage = plan.id === "growth" && isCurrent

          return (
            <Card
              key={plan.id}
              className={cn(
                "relative h-full transition-all duration-300 hover:-translate-y-1 hover:shadow-lg",
                theme.card,
                (topBadges.length > 0 || isAnnualPro) && "overflow-visible pt-6",
                isAnnualPro && "md:scale-[1.02]",
                ringClass
              )}
            >
              <div className={cn("absolute inset-x-0 top-0 h-1 rounded-t-xl", theme.accent)} aria-hidden />
              {topBadges.length > 0 ? (
                <div className="absolute -top-3 left-1/2 flex -translate-x-1/2 flex-wrap justify-center gap-2">
                  {topBadges.map((badge) => (
                    <Badge key={badge.text} className={cn("whitespace-nowrap px-3", badge.className)}>{badge.text}</Badge>
                  ))}
                </div>
              ) : null}

              <CardContent className="flex h-full flex-col gap-5 p-6">
                <div className="flex flex-col gap-1">
                  <div className={cn("text-xs font-bold uppercase tracking-wide", theme.name)}>{plan.name}</div>
                  <p className="text-sm text-muted-foreground">{plan.tagline}</p>
                  {isAnnualPro && plan.annualDemandBadge ? (
                    <Badge className="mt-2 w-fit border-0 bg-amber-300 text-zinc-950">{plan.annualDemandBadge}</Badge>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-4xl font-black">{isFree ? "Free" : formatInr(price.perMonth)}</span>
                    {!isFree ? <span className="text-sm font-semibold text-muted-foreground">/month</span> : null}
                    {showStrikethrough ? (
                      <span className="text-sm font-semibold text-[#ED1648]/60 line-through">{formatInr(plan.prices.monthly.perMonth)}</span>
                    ) : null}
                  </div>

                  {!isFree && period !== "monthly" ? (
                    <div className="text-xs font-semibold text-muted-foreground">
                      {formatInr(price.total)} total for {activePeriod.label}
                    </div>
                  ) : null}

                  {savings > 0 ? (
                    <div className={cn("mt-1 text-sm font-black", isAnnualPro ? "text-[#ED1648]" : "text-foreground")}>
                      Save {formatInr(savings)} {activePeriod.savingSuffix}
                    </div>
                  ) : null}

                  {showGrowthUsage ? (
                    <div className={cn("mt-2 rounded-md px-3 py-2 text-xs font-semibold", theme.usage)}>
                      {state.clean_exports_used} of 10 clean exports used this month
                    </div>
                  ) : null}
                </div>

                <ul className="flex flex-1 flex-col gap-2">
                  {plan.features.map((feature) => (
                    <li key={feature.text} className="flex items-start gap-2 text-sm">
                      {feature.included ? (
                        <Check className={cn("mt-0.5 size-4 shrink-0", theme.check)} aria-hidden />
                      ) : (
                        <X className="mt-0.5 size-4 shrink-0 text-[#ED1648]" aria-hidden />
                      )}
                      <span className={cn(!feature.included && "text-muted-foreground")}>{feature.text}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  type="button"
                  disabled={isFree ? freeDisabled : isCurrent || plan.ctaDisabled}
                  variant={isCurrent || isAnnualPro ? "default" : "outline"}
                  className={cn("w-full", !isCurrent && (isAnnualPro ? "bg-[#ED1648] text-white hover:bg-[#c9123d]" : theme.button))}
                  onClick={() => {
                    if (isFree) {
                      void switchToFree(currentPlan !== "starter")
                      return
                    }
                    contactForPlan(plan, activePeriod.label, state.accountEmail, storeName)
                  }}
                >
                  {isFree ? (switchingFree ? "Switching..." : freeCta) : isCurrent ? "Current plan" : plan.cta}
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <p className="mt-8 text-center text-xs text-muted-foreground">
        Entitlements are plan-based: Free includes 1 flyer template and 1 watermarked export each month, Growth has 10 clean exports/month, and Pro has unlimited clean exports.
      </p>
    </div>
  )
}
