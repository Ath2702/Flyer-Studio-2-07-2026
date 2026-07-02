import type { SupabaseClient } from "@supabase/supabase-js"

import { isUnlimitedDemoAccount } from "@/lib/billing/demo-account"
import { isPlan, type Plan } from "@/lib/plan"
import { getSupabaseAdmin } from "@/lib/supabase/admin"

const DAY_MS = 24 * 60 * 60 * 1000
const TRIAL_GRACE_DAYS = 5

export type AccountAccessStatus =
  | "active"
  | "trial"
  | "trial_expired"
  | "pending_approval"
  | "locked"
  | "suspended"
  | "free"

export type AccountAccess = {
  status: AccountAccessStatus
  canUseEditor: boolean
  canExport: boolean
  canDownload: boolean
  canPreview: boolean
  trialCreditsRemaining: number
  trialDaysRemaining: number
  lockoutCountdownDays: number
  message?: string
}

type StoreAccountRow = {
  id: string
  account_status: string | null
  signup_source: string | null
  plan: string | null
  plan_expires_at: string | null
  trial_credits_total: number | null
  trial_credits_used: number | null
  trial_started_at: string | null
  trial_expires_at: string | null
  access_locked_at: string | null
}

function parseDate(value: string | null | undefined) {
  if (!value) return null
  const time = new Date(value).getTime()
  return Number.isFinite(time) ? new Date(time) : null
}

function positiveInt(value: number | null | undefined, fallback: number) {
  return Number.isFinite(value) && Number(value) > 0 ? Math.floor(Number(value)) : fallback
}

function nonNegativeInt(value: number | null | undefined) {
  return Number.isFinite(value) && Number(value) > 0 ? Math.floor(Number(value)) : 0
}

function trialRemaining(total: number, used: number) {
  return Math.max(0, total - used)
}

function daysRemaining(until: Date, now: Date) {
  return Math.max(0, Math.ceil((until.getTime() - now.getTime()) / DAY_MS))
}

function daysSince(since: Date, now: Date) {
  return Math.max(0, Math.floor((now.getTime() - since.getTime()) / DAY_MS))
}

function access(
  status: AccountAccessStatus,
  allowed: { editor: boolean; export: boolean; download: boolean; preview: boolean },
  details: Partial<Pick<AccountAccess, "trialCreditsRemaining" | "trialDaysRemaining" | "lockoutCountdownDays" | "message">> = {}
): AccountAccess {
  return {
    status,
    canUseEditor: allowed.editor,
    canExport: allowed.export,
    canDownload: allowed.download,
    canPreview: allowed.preview,
    trialCreditsRemaining: details.trialCreditsRemaining ?? 0,
    trialDaysRemaining: details.trialDaysRemaining ?? 0,
    lockoutCountdownDays: details.lockoutCountdownDays ?? 0,
    message: details.message,
  }
}

function blocked(status: "locked" | "suspended", message: string) {
  return access(status, { editor: false, export: false, download: false, preview: false }, { message })
}

function isPaidPlanActive(plan: Plan, expiresAt: Date | null, now: Date) {
  return plan !== "starter" && Boolean(expiresAt && expiresAt.getTime() > now.getTime())
}

async function lockStore(supabase: SupabaseClient, storeId: string, now: Date) {
  // account_status/access_locked_at are billing/account columns locked from the
  // user role by the stores_protect_billing trigger, so this must write via the
  // service-role client (falls back to the passed client in tests without a key).
  const writer = getSupabaseAdmin() ?? supabase
  await writer
    .from("stores")
    .update({ account_status: "locked", access_locked_at: now.toISOString() })
    .eq("id", storeId)
}

export async function resolveAccountAccess(
  supabase: SupabaseClient,
  userId: string,
  options: { accountEmail?: string | null } = {}
): Promise<AccountAccess | null> {
  const { data, error } = await supabase
    .from("stores")
    .select("id, account_status, signup_source, plan, plan_expires_at, trial_credits_total, trial_credits_used, trial_started_at, trial_expires_at, access_locked_at")
    .eq("owner_id", userId)
    .maybeSingle()

  if (error || !data) return null

  const row = data as StoreAccountRow
  const now = new Date()
  const accountStatus = row.account_status ?? "approved"

  if (isUnlimitedDemoAccount(options.accountEmail)) {
    return access("active", { editor: true, export: true, download: true, preview: true })
  }

  if (accountStatus === "locked") {
    return blocked("locked", "Your access is locked. Please upgrade your plan to continue.")
  }
  if (accountStatus === "suspended") {
    return blocked("suspended", "Your account is suspended. Please contact support.")
  }

  const plan = isPlan(row.plan) ? row.plan : "starter"
  const planExpiresAt = parseDate(row.plan_expires_at)
  if (isPaidPlanActive(plan, planExpiresAt, now)) {
    return access("active", { editor: true, export: true, download: true, preview: true })
  }

  const trialExpiresAt = parseDate(row.trial_expires_at)
  const hasTrialWindow = Boolean(row.trial_started_at || trialExpiresAt)
  const trialCreditsTotal = positiveInt(row.trial_credits_total, 3)
  const trialCreditsUsed = nonNegativeInt(row.trial_credits_used)
  const trialCreditsRemaining = trialRemaining(trialCreditsTotal, trialCreditsUsed)

  if (hasTrialWindow && trialExpiresAt) {
    if (trialExpiresAt.getTime() > now.getTime() && trialCreditsRemaining > 0) {
      return access("trial", { editor: true, export: true, download: true, preview: true }, {
        trialCreditsRemaining,
        trialDaysRemaining: daysRemaining(trialExpiresAt, now),
      })
    }

    if (trialExpiresAt.getTime() > now.getTime() && trialCreditsRemaining <= 0) {
      return access("trial_expired", { editor: false, export: false, download: false, preview: true }, {
        trialCreditsRemaining: 0,
        trialDaysRemaining: daysRemaining(trialExpiresAt, now),
        lockoutCountdownDays: TRIAL_GRACE_DAYS,
        message: "Your trial credits are used up. Upgrade or switch to Free plan to keep access.",
      })
    }

    const expiredDays = daysSince(trialExpiresAt, now)
    if (expiredDays <= TRIAL_GRACE_DAYS) {
      const countdown = Math.max(1, TRIAL_GRACE_DAYS - expiredDays)
      return access("trial_expired", { editor: false, export: false, download: false, preview: true }, {
        lockoutCountdownDays: countdown,
        message: `Your trial has expired. Upgrade within ${countdown} days or switch to Free plan to keep access.`,
      })
    }

    if (plan === "starter") {
      await lockStore(supabase, row.id, now)
    }

    return blocked("locked", "Your trial has ended. Please upgrade your plan to continue.")
  }

  return access("free", { editor: true, export: true, download: true, preview: true })
}
