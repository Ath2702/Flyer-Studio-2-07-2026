import { describe, expect, it } from "vitest"

import {
  BILLING_PLANS,
  getPeriodDiscountLabel,
  getPlanSavings,
} from "@/lib/billing/plans"

function plan(id: "starter" | "growth" | "pro") {
  const found = BILLING_PLANS.find((candidate) => candidate.id === id)
  if (!found) throw new Error(`Missing plan ${id}`)
  return found
}

describe("billing plans", () => {
  it("prices Growth at the requested monthly and multi-month rates", () => {
    const growth = plan("growth")

    expect(growth.prices.monthly).toEqual({ perMonth: 1499, total: 1499 })
    expect(growth.prices.quarterly).toEqual({ perMonth: 1299, total: 3897 })
    expect(growth.prices.half_yearly).toEqual({ perMonth: 999, total: 5994 })
    expect(growth.prices.annual).toEqual({ perMonth: 899, total: 10788 })
    expect(getPlanSavings(growth, "quarterly")).toBe(600)
    expect(getPlanSavings(growth, "annual")).toBe(7200)
  })

  it("prices Pro with the promotional totals that make yearly the best value", () => {
    const pro = plan("pro")

    expect(pro.prices.monthly).toEqual({ perMonth: 2599, total: 2599 })
    expect(pro.prices.quarterly).toEqual({ perMonth: 2000, total: 5999 })
    expect(pro.prices.half_yearly).toEqual({ perMonth: 1333, total: 7999 })
    expect(pro.prices.annual).toEqual({ perMonth: 1250, total: 14999 })
    expect(getPlanSavings(pro, "quarterly")).toBe(1798)
    expect(getPlanSavings(pro, "half_yearly")).toBe(7595)
    expect(getPlanSavings(pro, "annual")).toBe(16189)
    expect(pro.prices.annual.perMonth).toBeLessThan(pro.prices.half_yearly.perMonth)
  })

  it("keeps plan feature copy aligned with template, hero, and product library access", () => {
    expect(plan("starter").name).toBe("Free")
    expect(plan("starter").features.map((feature) => feature.text)).toContain("Edit 1 flyer template per month")
    expect(plan("starter").features.map((feature) => feature.text)).toContain("1 watermarked export per month")
    expect(plan("starter").features.map((feature) => feature.text)).not.toContain("Unlimited watermarked exports")
    expect(plan("growth").features.map((feature) => feature.text)).toEqual(expect.arrayContaining([
      "Limited templates and hero images",
      "Product image library access",
    ]))
    expect(plan("pro").features.map((feature) => feature.text)).toEqual(expect.arrayContaining([
      "Everything in Growth",
      "Unlimited templates and hero images",
    ]))
    expect(plan("pro").annualBadge).toBe("Best value")
    expect(plan("pro").annualDemandBadge).toBe("High demand")
  })

  it("shows accurate off labels from the Growth price ladder", () => {
    expect(getPeriodDiscountLabel("monthly")).toBeNull()
    expect(getPeriodDiscountLabel("quarterly")).toBe("-13%")
    expect(getPeriodDiscountLabel("half_yearly")).toBe("-33%")
    expect(getPeriodDiscountLabel("annual")).toBe("-40%")
  })
})
