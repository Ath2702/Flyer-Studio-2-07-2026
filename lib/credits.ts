import type { SupabaseClient } from "@supabase/supabase-js"

import { isPlan, PLAN_LIMITS, type Plan } from "@/lib/plan"

const RESET_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000

export interface CreditsState {
  plan: Plan
  creditsUsed: number
  creditsRemaining: number
  canExport: boolean
  watermark: boolean
  planExpiresAt: string | null
}

interface StoreCreditsRow {
  id: string
  plan: string | null
  plan_expires_at: string | null
  credits_used: number | null
  credits_reset_at: string | null
}

function deriveRemaining(plan: Plan, creditsUsed: number): { remaining: number; canExport: boolean } {
  const limits = PLAN_LIMITS[plan]
  if (limits.unlimited || limits.creditsPerMonth === Infinity) {
    return { remaining: Infinity, canExport: true }
  }
  const remaining = Math.max(0, limits.creditsPerMonth - creditsUsed)
  return { remaining, canExport: remaining > 0 }
}

export async function resolveCreditsForUser(
  supabase: SupabaseClient,
  userId: string
): Promise<CreditsState | null> {
  const { data, error } = await supabase
    .from("stores")
    .select("id, plan, plan_expires_at, credits_used, credits_reset_at")
    .eq("owner_id", userId)
    .maybeSingle()

  if (error || !data) return null
  const row = data as StoreCreditsRow

  const now = new Date()
  const nowIso = now.toISOString()

  let plan: Plan = isPlan(row.plan) ? row.plan : "starter"
  let creditsUsed = row.credits_used ?? 0
  let planExpiresAt: string | null = row.plan_expires_at ?? null
  const updates: Record<string, unknown> = {}

  if (row.plan_expires_at && new Date(row.plan_expires_at).getTime() < now.getTime() && plan !== "starter") {
    plan = "starter"
    planExpiresAt = null
    updates.plan = "starter"
    updates.plan_expires_at = null
  }

  const resetAt = row.credits_reset_at ? new Date(row.credits_reset_at) : null
  if (!resetAt || now.getTime() - resetAt.getTime() >= RESET_INTERVAL_MS) {
    creditsUsed = 0
    updates.credits_used = 0
    updates.credits_reset_at = nowIso
  }

  if (Object.keys(updates).length > 0) {
    await supabase.from("stores").update(updates).eq("id", row.id)
  }

  const { remaining, canExport } = deriveRemaining(plan, creditsUsed)
  return {
    plan,
    creditsUsed,
    creditsRemaining: remaining,
    canExport,
    watermark: PLAN_LIMITS[plan].watermark,
    planExpiresAt,
  }
}

export async function consumeCredit(
  supabase: SupabaseClient,
  userId: string
): Promise<{ ok: true; state: CreditsState } | { ok: false; reason: "not_found" | "no_credits"; state: CreditsState | null }> {
  const state = await resolveCreditsForUser(supabase, userId)
  if (!state) return { ok: false, reason: "not_found", state: null }
  if (!state.canExport) return { ok: false, reason: "no_credits", state }

  if (state.creditsRemaining !== Infinity) {
    const { data: storeRow } = await supabase
      .from("stores")
      .select("id, credits_used")
      .eq("owner_id", userId)
      .maybeSingle()

    if (storeRow) {
      const nextUsed = (storeRow.credits_used ?? 0) + 1
      await supabase.from("stores").update({ credits_used: nextUsed }).eq("id", storeRow.id)
      return {
        ok: true,
        state: {
          ...state,
          creditsUsed: nextUsed,
          creditsRemaining: Math.max(0, state.creditsRemaining - 1),
        },
      }
    }
  }

  return { ok: true, state }
}
