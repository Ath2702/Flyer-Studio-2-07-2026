import { useEffect, useState } from "react"

import { AI_LAB_CREDITS_CHANGED_EVENT, getEditsRemaining, getGenerationsRemaining } from "@/lib/ai-lab/credits"
import { isUnlimitedDemoAccount, normalizeAccountEmail } from "@/lib/billing/demo-account"

export type PlanId = "starter" | "growth" | "pro"

export type EntitlementState = {
  plan: PlanId
  clean_exports_used: number
  clean_exports_limit: number | "unlimited"
  watermarked_exports_used: number
  watermarked_exports_limit: number | "unlimited"
  flyersCount?: number
  accountEmail?: string | null
}

export type Entitlements = {
  plan: PlanId
  can_create_draft: boolean
  can_export_clean_png: boolean
  can_export_clean_pdf: boolean
  can_export_watermarked: boolean
  can_share_whatsapp: boolean
  watermark_required_on_preview: boolean
  watermark_required_on_export: boolean
  clean_exports_remaining: number | "unlimited"
  draft_limit_message?: string
  export_limit_message?: string
}

export type ExportUsageKind = "clean" | "watermarked"

export const BILLING_ENTITLEMENT_STORAGE_KEY = "alphenta_billing_entitlements_v1"
export const BILLING_ENTITLEMENT_CHANGED_EVENT = "billing-entitlements-changed"
export const AI_LAB_ENABLED_PLANS: PlanId[] = ["pro"]

export const CLEAN_EXPORT_STARTER_MESSAGE = "Free exports include a Flyer Studio watermark. Upgrade to Growth or Pro for clean PNG/PDF exports."
export const STARTER_DRAFT_LIMIT_MESSAGE = "You have used your 1 flyer template credit for this month. Upgrade to Growth or Pro to create more."
export const STARTER_WATERMARK_LIMIT_MESSAGE = "You have used your 1 watermarked export for this month. Upgrade to Growth or Pro for more exports."
export const GROWTH_CLEAN_LIMIT_MESSAGE = "You have used all 10 clean exports this month. Upgrade to Pro for unlimited exports."

const PLAN_LIMITS: Record<PlanId, Pick<EntitlementState, "clean_exports_limit" | "watermarked_exports_limit">> = {
  starter: { clean_exports_limit: 0, watermarked_exports_limit: 1 },
  growth: { clean_exports_limit: 10, watermarked_exports_limit: "unlimited" },
  pro: { clean_exports_limit: "unlimited", watermarked_exports_limit: 0 },
}

function isPlanId(value: unknown): value is PlanId {
  return value === "starter" || value === "growth" || value === "pro"
}

function cleanCount(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
}

function remaining(used: number, limit: number | "unlimited") {
  if (limit === "unlimited") return "unlimited"
  return Math.max(0, limit - used)
}

function underLimit(used: number, limit: number | "unlimited") {
  if (limit === "unlimited") return true
  return used < limit
}

export function normalizeEntitlementState(value: Partial<EntitlementState> = {}): EntitlementState {
  const plan = isPlanId(value.plan) ? value.plan : "starter"
  return {
    plan,
    clean_exports_used: cleanCount(value.clean_exports_used),
    clean_exports_limit: PLAN_LIMITS[plan].clean_exports_limit,
    watermarked_exports_used: cleanCount(value.watermarked_exports_used),
    watermarked_exports_limit: PLAN_LIMITS[plan].watermarked_exports_limit,
    flyersCount: value.flyersCount,
    accountEmail: normalizeAccountEmail(value.accountEmail),
  }
}

export function getEntitlements(state: EntitlementState): Entitlements {
  const normalized = normalizeEntitlementState(state)
  const cleanRemaining = remaining(normalized.clean_exports_used, normalized.clean_exports_limit)

  if (normalized.plan === "starter") {
    if (isUnlimitedDemoAccount(normalized.accountEmail)) {
      return {
        plan: "starter",
        can_create_draft: true,
        can_export_clean_png: true,
        can_export_clean_pdf: true,
        can_export_watermarked: true,
        can_share_whatsapp: true,
        watermark_required_on_preview: false,
        watermark_required_on_export: false,
        clean_exports_remaining: "unlimited",
      }
    }

    const count = state.flyersCount ?? 0
    const canCreate = count < 1
    const canExportWatermarked = underLimit(normalized.watermarked_exports_used, normalized.watermarked_exports_limit)
    return {
      plan: "starter",
      can_create_draft: canCreate,
      can_export_clean_png: false,
      can_export_clean_pdf: false,
      can_export_watermarked: canExportWatermarked,
      can_share_whatsapp: canExportWatermarked,
      watermark_required_on_preview: true,
      watermark_required_on_export: true,
      clean_exports_remaining: 0,
      draft_limit_message: canCreate ? undefined : STARTER_DRAFT_LIMIT_MESSAGE,
      export_limit_message: canExportWatermarked ? undefined : STARTER_WATERMARK_LIMIT_MESSAGE,
    }
  }

  if (normalized.plan === "growth") {
    const canExportClean = underLimit(normalized.clean_exports_used, normalized.clean_exports_limit)
    return {
      plan: "growth",
      can_create_draft: true,
      can_export_clean_png: canExportClean,
      can_export_clean_pdf: canExportClean,
      can_export_watermarked: true,
      can_share_whatsapp: true,
      watermark_required_on_preview: false,
      watermark_required_on_export: false,
      clean_exports_remaining: cleanRemaining,
      export_limit_message: canExportClean ? undefined : GROWTH_CLEAN_LIMIT_MESSAGE,
    }
  }

  return {
    plan: "pro",
    can_create_draft: true,
    can_export_clean_png: true,
    can_export_clean_pdf: true,
    can_export_watermarked: false,
    can_share_whatsapp: true,
    watermark_required_on_preview: false,
    watermark_required_on_export: false,
    clean_exports_remaining: "unlimited",
  }
}

function notifyEntitlementChange() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(BILLING_ENTITLEMENT_CHANGED_EVENT))
}

export function readLocalEntitlementState(): EntitlementState {
  if (typeof window === "undefined") return normalizeEntitlementState()

  try {
    const raw = window.localStorage.getItem(BILLING_ENTITLEMENT_STORAGE_KEY)
    return normalizeEntitlementState(raw ? JSON.parse(raw) as Partial<EntitlementState> : undefined)
  } catch {
    return normalizeEntitlementState()
  }
}

export function writeLocalEntitlementState(nextState: Partial<EntitlementState>): EntitlementState {
  const normalized = normalizeEntitlementState(nextState)
  if (typeof window !== "undefined") {
    window.localStorage.setItem(BILLING_ENTITLEMENT_STORAGE_KEY, JSON.stringify(normalized))
    notifyEntitlementChange()
  }
  return normalized
}

export function setLocalPlan(plan: PlanId): EntitlementState {
  const current = readLocalEntitlementState()
  return writeLocalEntitlementState({
    ...current,
    plan,
    clean_exports_used: 0,
    watermarked_exports_used: 0,
  })
}

export function incrementExportUsage(kind: ExportUsageKind): EntitlementState {
  const current = readLocalEntitlementState()
  return writeLocalEntitlementState({
    ...current,
    clean_exports_used: current.clean_exports_used + (kind === "clean" ? 1 : 0),
    watermarked_exports_used: current.watermarked_exports_used + (kind === "watermarked" ? 1 : 0),
  })
}

export function useLocalEntitlements() {
  const [state, setState] = useState<EntitlementState>(() => normalizeEntitlementState())
  const [flyersCount, setFlyersCount] = useState(0)
  const [accountEmail, setAccountEmail] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const sync = async () => {
      setState(readLocalEntitlementState())
      try {
        const { getBrowserSupabase } = await import("@/lib/supabase/client")
        const supabase = getBrowserSupabase()
        const { data } = supabase ? await supabase.auth.getUser() : { data: { user: null } }
        if (!cancelled) setAccountEmail(normalizeAccountEmail(data.user?.email))
      } catch {
        if (!cancelled) setAccountEmail(null)
      }
      try {
        const { listUserFlyers } = await import("@/lib/flyer-db")
        const list = await listUserFlyers()
        if (!cancelled) setFlyersCount(list.length)
      } catch {
        let count = 0
        if (typeof window !== "undefined") {
          for (let i = 0; i < localStorage.length; i++) {
            if (localStorage.key(i)?.startsWith("shelfsnap_flyer_zones_v1:")) {
              count++
            }
          }
        }
        if (!cancelled) setFlyersCount(count)
      }
    }
    window.addEventListener(BILLING_ENTITLEMENT_CHANGED_EVENT, sync)
    window.addEventListener("storage", sync)
    window.addEventListener("shelfsnap:flyer-history-changed", sync)
    sync()
    return () => {
      cancelled = true
      window.removeEventListener(BILLING_ENTITLEMENT_CHANGED_EVENT, sync)
      window.removeEventListener("storage", sync)
      window.removeEventListener("shelfsnap:flyer-history-changed", sync)
    }
  }, [])

  return {
    state,
    entitlements: getEntitlements({ ...state, flyersCount, accountEmail }),
    setPlan: setLocalPlan,
  }
}

/**
 * Decides AI Lab UI access. Real gating is the Pro plan and is never removed. For LOCAL dev QA,
 * NEXT_PUBLIC_DEV_PREVIEW=1 unlocks the UI for any plan — this flag must never be set in production,
 * so production keeps showing Free/Starter the "AI Lab is included with Pro" gate.
 */
export function resolveAILabAccess(
  plan: PlanId,
  devPreview: boolean = process.env.NEXT_PUBLIC_DEV_PREVIEW === "1"
): { canAccess: boolean; devPreviewAccess: boolean } {
  const proAccess = AI_LAB_ENABLED_PLANS.includes(plan)
  return {
    canAccess: proAccess || devPreview,
    // True only when the dev flag (not a real Pro plan) is what granted access — drives the dev label.
    devPreviewAccess: devPreview && !proAccess,
  }
}

export function useAILabEntitlement() {
  const [snapshot, setSnapshot] = useState(() => ({
    state: normalizeEntitlementState(),
    generationsRemaining: getGenerationsRemaining(),
  }))

  useEffect(() => {
    const sync = () => {
      setSnapshot({
        state: readLocalEntitlementState(),
        generationsRemaining: getGenerationsRemaining(),
      })
    }
    window.addEventListener(BILLING_ENTITLEMENT_CHANGED_EVENT, sync)
    window.addEventListener(AI_LAB_CREDITS_CHANGED_EVENT, sync)
    window.addEventListener("storage", sync)
    sync()
    return () => {
      window.removeEventListener(BILLING_ENTITLEMENT_CHANGED_EVENT, sync)
      window.removeEventListener(AI_LAB_CREDITS_CHANGED_EVENT, sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

  const access = resolveAILabAccess(snapshot.state.plan)
  return {
    canAccess: access.canAccess,
    devPreviewAccess: access.devPreviewAccess,
    generationsRemaining: snapshot.generationsRemaining,
    editsRemainingForFlyer: getEditsRemaining,
  }
}
