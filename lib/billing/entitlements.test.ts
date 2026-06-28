import { renderHook, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  AI_LAB_ENABLED_PLANS,
  BILLING_ENTITLEMENT_STORAGE_KEY,
  getEntitlements,
  incrementExportUsage,
  normalizeEntitlementState,
  readLocalEntitlementState,
  resolveAILabAccess,
  setLocalPlan,
  useAILabEntitlement,
} from "@/lib/billing/entitlements"

describe("billing entitlements", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.spyOn(window, "dispatchEvent")
  })

  it("allows one Free flyer template and one watermarked export per month", () => {
    const freeState = normalizeEntitlementState({ plan: "starter", flyersCount: 0, watermarked_exports_used: 0 })
    const underLimit = getEntitlements(freeState)
    const atTemplateLimit = getEntitlements(normalizeEntitlementState({ plan: "starter", flyersCount: 1, watermarked_exports_used: 0 }))
    const atExportLimit = getEntitlements(normalizeEntitlementState({ plan: "starter", flyersCount: 0, watermarked_exports_used: 1 }))

    expect(freeState.watermarked_exports_limit).toBe(1)
    expect(underLimit.can_create_draft).toBe(true)
    expect(underLimit.can_export_clean_png).toBe(false)
    expect(underLimit.can_export_clean_pdf).toBe(false)
    expect(underLimit.can_export_watermarked).toBe(true)
    expect(underLimit.can_share_whatsapp).toBe(true)
    expect(underLimit.watermark_required_on_preview).toBe(true)
    expect(underLimit.watermark_required_on_export).toBe(true)

    expect(atTemplateLimit.can_create_draft).toBe(false)
    expect(atTemplateLimit.draft_limit_message).toContain("1 flyer template")

    expect(atExportLimit.can_create_draft).toBe(true)
    expect(atExportLimit.can_export_watermarked).toBe(false)
    expect(atExportLimit.can_share_whatsapp).toBe(false)
    expect(atExportLimit.export_limit_message).toContain("1 watermarked export")
  })

  it("gives the demo account unlimited Free-plan demo credits", () => {
    const demo = getEntitlements(normalizeEntitlementState({
      plan: "starter",
      flyersCount: 99,
      accountEmail: "Demo@ShelfSnap.App",
    }))
    const regular = getEntitlements(normalizeEntitlementState({
      plan: "starter",
      flyersCount: 99,
      accountEmail: "owner@example.com",
    }))

    expect(demo.can_create_draft).toBe(true)
    expect(demo.can_export_clean_png).toBe(true)
    expect(demo.can_export_clean_pdf).toBe(true)
    expect(demo.can_export_watermarked).toBe(true)
    expect(demo.can_share_whatsapp).toBe(true)
    expect(demo.watermark_required_on_preview).toBe(false)
    expect(demo.watermark_required_on_export).toBe(false)
    expect(demo.clean_exports_remaining).toBe("unlimited")
    expect(demo.draft_limit_message).toBeUndefined()
    expect(regular.can_create_draft).toBe(false)
    expect(regular.draft_limit_message).toContain("1 flyer template")
  })

  it("allows Growth clean exports under 10 and blocks at 10", () => {
    const underLimit = getEntitlements(normalizeEntitlementState({ plan: "growth", clean_exports_used: 9 }))
    const atLimit = getEntitlements(normalizeEntitlementState({ plan: "growth", clean_exports_used: 10 }))

    expect(underLimit.can_export_clean_png).toBe(true)
    expect(underLimit.can_export_clean_pdf).toBe(true)
    expect(underLimit.can_share_whatsapp).toBe(true)
    expect(underLimit.clean_exports_remaining).toBe(1)

    expect(atLimit.can_export_clean_png).toBe(false)
    expect(atLimit.can_export_clean_pdf).toBe(false)
    expect(atLimit.can_export_watermarked).toBe(true)
    expect(atLimit.can_share_whatsapp).toBe(true)
    expect(atLimit.export_limit_message).toBe("You have used all 10 clean exports this month. Upgrade to Pro for unlimited exports.")
  })

  it("gives Pro unlimited clean exports", () => {
    const entitlements = getEntitlements(normalizeEntitlementState({ plan: "pro", clean_exports_used: 999 }))

    expect(entitlements.can_create_draft).toBe(true)
    expect(entitlements.can_export_clean_png).toBe(true)
    expect(entitlements.can_export_clean_pdf).toBe(true)
    expect(entitlements.can_share_whatsapp).toBe(true)
    expect(entitlements.clean_exports_remaining).toBe("unlimited")
    expect(entitlements.watermark_required_on_preview).toBe(false)
  })

  it("defaults local users to Starter and increments only successful export usage", () => {
    expect(readLocalEntitlementState().plan).toBe("starter")

    setLocalPlan("growth")
    incrementExportUsage("clean")

    expect(JSON.parse(localStorage.getItem(BILLING_ENTITLEMENT_STORAGE_KEY) ?? "{}")).toMatchObject({
      plan: "growth",
      clean_exports_used: 1,
      watermarked_exports_used: 0,
    })
    expect(window.dispatchEvent).toHaveBeenCalled()
  })

  it("exposes AI Lab only to Pro users with local daily credit counts", async () => {
    expect(AI_LAB_ENABLED_PLANS).toEqual(["pro"])

    setLocalPlan("growth")
    const growth = renderHook(() => useAILabEntitlement())

    await waitFor(() => expect(growth.result.current.canAccess).toBe(false))
    growth.unmount()

    setLocalPlan("pro")
    const pro = renderHook(() => useAILabEntitlement())

    await waitFor(() => expect(pro.result.current.canAccess).toBe(true))
    expect(pro.result.current.generationsRemaining).toBe(5)
    expect(pro.result.current.editsRemainingForFlyer("ai-123")).toBe(3)
  })

  it("unlocks the AI Lab UI for a non-Pro user under dev preview", async () => {
    vi.stubEnv("NEXT_PUBLIC_DEV_PREVIEW", "1")
    setLocalPlan("starter")
    const devUser = renderHook(() => useAILabEntitlement())

    await waitFor(() => expect(devUser.result.current.canAccess).toBe(true))
    expect(devUser.result.current.devPreviewAccess).toBe(true)
    devUser.unmount()
    vi.unstubAllEnvs()
  })
})

describe("resolveAILabAccess", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("shows the Pro gate for Free/Starter and Growth users in production", () => {
    expect(resolveAILabAccess("starter", false)).toEqual({ canAccess: false, devPreviewAccess: false })
    expect(resolveAILabAccess("growth", false)).toEqual({ canAccess: false, devPreviewAccess: false })
  })

  it("allows real Pro users with no dev-preview label", () => {
    expect(resolveAILabAccess("pro", false)).toEqual({ canAccess: true, devPreviewAccess: false })
  })

  it("unlocks AI Lab for a non-Pro user under dev preview, and flags the dev label", () => {
    expect(resolveAILabAccess("starter", true)).toEqual({ canAccess: true, devPreviewAccess: true })
  })

  it("does not show the dev label for a real Pro user even under dev preview", () => {
    expect(resolveAILabAccess("pro", true)).toEqual({ canAccess: true, devPreviewAccess: false })
  })

  it("reads NEXT_PUBLIC_DEV_PREVIEW when the devPreview argument is omitted", () => {
    vi.stubEnv("NEXT_PUBLIC_DEV_PREVIEW", "1")
    expect(resolveAILabAccess("starter").canAccess).toBe(true)

    vi.stubEnv("NEXT_PUBLIC_DEV_PREVIEW", "")
    expect(resolveAILabAccess("starter").canAccess).toBe(false)
  })
})
