"use client"

import { useEffect, useState } from "react"
import { Check, X, QrCode } from "lucide-react"
import qrCodeImg from "./qr-code.png"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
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
      { text: "Customize up to 5 templates", included: true },
      { text: "Clean PNG/PDF export unlocked", included: true },
      { text: "WhatsApp-ready sharing", included: true },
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
    cta: "Activate via UPI QR",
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
    cta: "Activate via UPI QR",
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
  const [starterFlyersCount, setStarterFlyersCount] = useState(0)

  useEffect(() => {
    async function loadFlyers() {
      try {
        const { listUserFlyers } = await import("@/lib/flyer-db")
        const flyers = await listUserFlyers()
        setStarterFlyersCount(flyers.length)
      } catch {
        let count = 0
        if (typeof window !== "undefined") {
          for (let i = 0; i < localStorage.length; i++) {
            if (localStorage.key(i)?.startsWith("shelfsnap_flyer_zones_v1:")) {
              count++
            }
          }
        }
        setStarterFlyersCount(count)
      }
    }
    void loadFlyers()
  }, [])

  // Payment Modal States
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
  const [selectedPlanForPayment, setSelectedPlanForPayment] = useState<Plan | null>(null)

  const handlePlanSelection = (plan: Plan) => {
    if (plan.id === "starter") return
    setSelectedPlanForPayment(plan)
    setIsPaymentModalOpen(true)
  }

  // Generate dynamic WhatsApp link for Lokesh Sharma
  const getWhatsAppLink = () => {
  if (!selectedPlanForPayment) return ""
  
  const planName = selectedPlanForPayment.name;
  const planDuration = activePeriod.label;
  const planAmount = formatInr(selectedPlanForPayment.prices[period].total);

  const text = `*NEW SUBSCRIPTION REQUEST*%0A%0A` +
               `Hello Alphenta AI,%0A` +
               `I want to subscribe to the following plan:%0A%0A` +
               `• *Plan Name:* ${planName}%0A` +
               `• *Duration:* ${planDuration}%0A` +
               `• *Total Amount Paid:* ${planAmount}%0A%0A` +
               `I have completed the payment via UPI QR Code.%0A` +
               `*Please find my payment receipt screenshot attached below:*`;

  return `https://wa.me/9373732601?text=${text}`
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-4xl font-black">Pick a plan</h1>
        <p className="text-sm text-muted-foreground">
          Select your plan, scan the QR code to pay, and send the receipt on WhatsApp for instant activation.
        </p>
      </div>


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
                  active ? "bg-foreground text-background shadow" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {p.label}
                {p.discountLabel ? (
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-black", active ? "bg-background/20 text-background" : "bg-emerald-100 text-emerald-700")}>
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
          const ringClass = isCurrent ? "ring-2 ring-emerald-500" : plan.highlight ? "ring-2 ring-[#ED1648]" : ""
          const topBadgeText = isCurrent ? "Current active plan" : plan.badge
          const topBadgeClass = isCurrent ? "bg-emerald-600 text-white" : "bg-[#ED1648] text-white"
          const showGrowthUsage = plan.id === "growth" && isCurrent

          return (
            <Card key={plan.id} className={cn("relative h-full", (plan.highlight || isCurrent) && "overflow-visible pt-6", ringClass)}>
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
                    <span className="text-4xl font-black">{isFree ? "Free" : formatInr(price.perMonth)}</span>
                    {!isFree ? <span className="text-sm font-semibold text-muted-foreground">/month</span> : null}
                    {showStrikethrough ? (
                      <span className="text-sm font-semibold text-[#ED1648]/60 line-through">{formatInr(plan.prices.monthly.perMonth)}</span>
                    ) : null}
                  </div>

                  {!isFree && period !== "monthly" ? (
                    <div className="text-xs font-semibold text-muted-foreground">
                      Total billing amount: {formatInr(price.total)} for {activePeriod.label}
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

                  {plan.id === "starter" && isCurrent ? (
                    <div className="mt-2 rounded-md bg-zinc-100 dark:bg-zinc-800/80 px-3 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      {starterFlyersCount} of 5 templates customized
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
                      <span className={cn(!feature.included && "text-muted-foreground")}>{feature.text}</span>
                    </li>
                  ))}
                </ul>

                <Button 
                  type="button" 
                  disabled={isFree} 
                  variant={isCurrent ? "default" : plan.highlight ? "default" : "outline"} 
                  className={cn("w-full", plan.highlight && !isCurrent && "bg-[#ED1648] hover:bg-[#ED1648]/90 text-white")}
                  onClick={() => handlePlanSelection(plan)}
                >
                  {isFree ? "Current free plan" : plan.cta}
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <p className="mt-8 text-center text-xs text-muted-foreground">
        Entitlements are plan-based: Starter has clean PNG/PDF exports but is limited to 5 customized templates, Growth has 10 clean exports/month, and Pro has unlimited clean exports.
      </p>

      {/* Manual Payment Modal / Dialog */}
      <Dialog open={isPaymentModalOpen} onOpenChange={setIsPaymentModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-bold">
              <QrCode className="size-5 text-[#ED1648]" />
              Pay via UPI QR Code
            </DialogTitle>
            <DialogDescription>
              Follow the manual step-by-step payment process below.
            </DialogDescription>
          </DialogHeader>

          {selectedPlanForPayment && (
            <div className="flex flex-col items-center justify-center gap-4 py-4 text-center">
              <div className="rounded-lg bg-muted p-3 w-full">
                <p className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">Selected Plan</p>
                <p className="text-lg font-bold">{selectedPlanForPayment.name} ({activePeriod.label})</p>
                <p className="text-2xl font-black text-emerald-600 mt-1">
                  {formatInr(selectedPlanForPayment.prices[period].total)}
                </p>
              </div>

              {/* QR Code Placeholder Wrapper */}
              <div className="relative flex size-48 items-center justify-center rounded-xl border-2 border-dashed bg-white p-2 shadow-sm">
                {/* ⚠️ NOTE: Replace /qr-code.png with your actual public path or direct image link */}
                <img 
                  src={qrCodeImg.src}
                  alt="Payment QR Code" 
                  className="h-full w-full object-contain"
                  onError={(e) => {
                    // Fallback visual in case image isn't configured yet
                    e.currentTarget.style.display = 'none';
                    const parent = e.currentTarget.parentElement;
                    if(parent) {
                      const msg = document.createElement('div');
                      msg.className = "text-xs font-medium text-destructive px-2";
                      msg.innerText = "[Place QR image inside public/qr-code.png]";
                      parent.appendChild(msg);
                    }
                  }}
                />
              </div>

              <div className="text-left text-xs space-y-1.5 text-muted-foreground max-w-xs border-t pt-3 w-full">
                <p className="font-bold text-foreground text-center mb-1">Steps to Activate:</p>
                <p>1. Open GooglePay, PhonePe, or Paytm.</p>
                <p>2. Scan the QR code shown above and pay <b>{formatInr(selectedPlanForPayment.prices[period].total)}</b>.</p>
                <p>3. Take a screenshot of your payment receipt.</p>
                <p>4. Click the button below to WhatsApp the receipt to <b>Alphenta AI (9373732601)</b>.</p>
              </div>

              <Button 
                className="w-full bg-[#25D366] hover:bg-[#20ba59] text-white font-bold flex gap-2 mt-2"
              >
                <a href={getWhatsAppLink()} target="_blank" rel="noopener noreferrer">
                  Send Receipt via WhatsApp
                </a>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}