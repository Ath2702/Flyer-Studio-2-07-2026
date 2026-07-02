import type { SupabaseClient } from "@supabase/supabase-js"

import { isPlan, PLAN_LIMITS, type Plan } from "@/lib/plan"
import { getSupabaseAdmin } from "@/lib/supabase/admin"

const RESET_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000

// Billing/account columns on `stores` (plan, credits_used, trial_*, account_status,
// …) are locked from the `authenticated` role at the DB level — a BEFORE UPDATE
// trigger reverts any change made by a non-service-role caller (see the
// stores_protect_billing migration). That closes the paywall-bypass where a user
// could self-grant Pro/credits via the client SDK. Consequently these legitimate
// server writes MUST go through the service-role admin client or they'd be silently
// reverted. Falls back to the caller's client when no service key is configured
// (unit tests), which keeps those deterministic.
function billingWriter(fallback: SupabaseClient): SupabaseClient {
  return getSupabaseAdmin() ?? fallback
}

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

export interface TrialCreditState {
  trialCreditsTotal: number
  trialCreditsUsed: number
  trialCreditsRemaining: number
  trialTemplatesUsed: string[]
  trialExpiresAt: string | null
}

interface StoreTrialCreditsRow {
  id: string
  account_status: string | null
  plan: string | null
  plan_expires_at: string | null
  trial_credits_total: number | null
  trial_credits_used: number | null
  trial_started_at: string | null
  trial_expires_at: string | null
  trial_templates_used: string[] | null
}

export type ConsumeTrialCreditResult =
  | { ok: true; alreadyUsed: boolean; state: TrialCreditState }
  | {
      ok: false
      reason: "not_found" | "account_blocked" | "not_trial" | "trial_expired" | "trial_exhausted"
      state: TrialCreditState | null
    }

function deriveRemaining(plan: Plan, creditsUsed: number): { remaining: number; canExport: boolean } {
  const limits = PLAN_LIMITS[plan]
  if (limits.unlimited || limits.creditsPerMonth === Infinity) {
    return { remaining: Infinity, canExport: true }
  }
  const remaining = Math.max(0, limits.creditsPerMonth - creditsUsed)
  return { remaining, canExport: remaining > 0 }
}

function cleanCount(value: number | null | undefined) {
  return Number.isFinite(value) && Number(value) > 0 ? Math.floor(Number(value)) : 0
}

function cleanLimit(value: number | null | undefined) {
  return Number.isFinite(value) && Number(value) > 0 ? Math.floor(Number(value)) : 3
}

function cleanTemplateList(value: string[] | null | undefined) {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string" && item.trim()) : []
}

function isFuture(value: string | null | undefined) {
  return Boolean(value && new Date(value).getTime() > Date.now())
}

function isPaidPlanActive(plan: Plan, expiresAt: string | null | undefined) {
  return plan !== "starter" && isFuture(expiresAt)
}

function trialState(row: StoreTrialCreditsRow, used = cleanCount(row.trial_credits_used)): TrialCreditState {
  const total = cleanLimit(row.trial_credits_total)
  return {
    trialCreditsTotal: total,
    trialCreditsUsed: used,
    trialCreditsRemaining: Math.max(0, total - used),
    trialTemplatesUsed: cleanTemplateList(row.trial_templates_used),
    trialExpiresAt: row.trial_expires_at ?? null,
  }
}

// Manual plan upgrades are intentionally admin-only. Supabase dashboard examples:
// UPDATE stores SET plan = 'growth', plan_expires_at = now() + interval '1 month', account_status = 'approved' WHERE owner_id = '<user-uuid>';
// UPDATE stores SET plan = 'pro', plan_expires_at = now() + interval '1 month', account_status = 'approved' WHERE owner_id = '<user-uuid>';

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
    await billingWriter(supabase).from("stores").update(updates).eq("id", row.id)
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
      await billingWriter(supabase).from("stores").update({ credits_used: nextUsed }).eq("id", storeRow.id)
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

export async function consumeTrialCredit(
  supabase: SupabaseClient,
  userId: string,
  templateId: string
): Promise<ConsumeTrialCreditResult> {
  const normalizedTemplateId = templateId.trim()
  if (!normalizedTemplateId) return { ok: false, reason: "not_trial", state: null }

  const { data, error } = await supabase
    .from("stores")
    .select("id, account_status, plan, plan_expires_at, trial_credits_total, trial_credits_used, trial_started_at, trial_expires_at, trial_templates_used")
    .eq("owner_id", userId)
    .maybeSingle()

  if (error || !data) return { ok: false, reason: "not_found", state: null }

  const row = data as StoreTrialCreditsRow
  const plan: Plan = isPlan(row.plan) ? row.plan : "starter"
  const state = trialState(row)

  if (row.account_status === "locked" || row.account_status === "suspended") {
    return { ok: false, reason: "account_blocked", state }
  }

  if (isPaidPlanActive(plan, row.plan_expires_at)) {
    return { ok: true, alreadyUsed: true, state }
  }

  if (plan !== "starter" || !row.trial_expires_at || !row.trial_started_at) {
    return { ok: false, reason: "not_trial", state }
  }

  if (!isFuture(row.trial_expires_at)) {
    return { ok: false, reason: "trial_expired", state }
  }

  const templatesUsed = cleanTemplateList(row.trial_templates_used)
  if (templatesUsed.includes(normalizedTemplateId)) {
    return { ok: true, alreadyUsed: true, state: { ...state, trialTemplatesUsed: templatesUsed } }
  }

  if (state.trialCreditsRemaining <= 0) {
    return { ok: false, reason: "trial_exhausted", state: { ...state, trialCreditsRemaining: 0 } }
  }

  const nextUsed = state.trialCreditsUsed + 1
  const nextTemplates = [...templatesUsed, normalizedTemplateId]
  await billingWriter(supabase)
    .from("stores")
    .update({
      trial_credits_used: nextUsed,
      trial_templates_used: nextTemplates,
    })
    .eq("id", row.id)

  return {
    ok: true,
    alreadyUsed: false,
    state: {
      ...state,
      trialCreditsUsed: nextUsed,
      trialCreditsRemaining: Math.max(0, state.trialCreditsTotal - nextUsed),
      trialTemplatesUsed: nextTemplates,
    },
  }
}
