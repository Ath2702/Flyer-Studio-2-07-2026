import type { SupabaseClient } from "@supabase/supabase-js"

import type { AILabTier } from "@/lib/ai-lab/ai-provider"
import { isPlan, type Plan } from "@/lib/plan"

// Server-authoritative AI Lab entitlement. The client only displays; the server
// decides access and which model tier runs. AI Lab requires the Pro plan; the
// premium tier additionally requires an active AI Pass (see 2026_06_add_ai_pass.sql).

export interface AILabEntitlement {
  storeId: string
  plan: Plan
  isPro: boolean
  aiPass: boolean
  tier: AILabTier
}

interface StoreEntitlementRow {
  id: string
  plan: string | null
  plan_expires_at: string | null
  ai_pass: boolean | null
  ai_pass_expires_at: string | null
}

export async function resolveAILabEntitlement(
  supabase: SupabaseClient,
  userId: string
): Promise<AILabEntitlement | null> {
  const { data, error } = await supabase
    .from("stores")
    .select("id, plan, plan_expires_at, ai_pass, ai_pass_expires_at")
    .eq("owner_id", userId)
    .maybeSingle()

  if (error || !data) return null
  const row = data as StoreEntitlementRow

  const now = Date.now()
  let plan: Plan = isPlan(row.plan) ? row.plan : "starter"
  if (row.plan_expires_at && new Date(row.plan_expires_at).getTime() < now && plan !== "starter") {
    plan = "starter"
  }

  const aiPassActive =
    Boolean(row.ai_pass) &&
    (!row.ai_pass_expires_at || new Date(row.ai_pass_expires_at).getTime() >= now)

  const isPro = plan === "pro"
  const aiPass = isPro && aiPassActive

  return {
    storeId: row.id,
    plan,
    isPro,
    aiPass,
    tier: aiPass ? "premium" : "standard",
  }
}
