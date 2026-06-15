import type { SupabaseClient } from "@supabase/supabase-js"

import type { AILabTier } from "@/lib/ai-lab/ai-provider"

// Server-side daily generation cap, enforced via the existing usage_log table so
// the client cannot bypass it. "Day" is an India-calendar day (resets at IST
// midnight) to match the user-facing copy. Limits are per store.

export const AI_LAB_GENERATE_ACTION = "ai_lab_generate"
export const AI_LAB_IMAGE_ACTION = "ai_lab_image"
export const AI_LAB_DAILY_LIMIT_STANDARD = 5
export const AI_LAB_DAILY_LIMIT_PREMIUM = 50

const IST_OFFSET_MIN = 330

function parseLimit(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback
}

// Hard per-store monthly cap on PAID AI hero images. This is the cost-control lever that
// guarantees the AI Pass margin: at ~₹3/image (Nano Banana 1), 100 images ≈ ₹330/mo, keeping
// total AI cost under the ~₹400 ceiling on a ₹1,000 pass (~64%+ margin). Env-overridable.
export const AI_LAB_IMAGE_MONTHLY_LIMIT = parseLimit(process.env.AI_LAB_IMAGE_MONTHLY_LIMIT, 100)

export function aiLabDailyLimit(tier: AILabTier): number {
  return tier === "premium" ? AI_LAB_DAILY_LIMIT_PREMIUM : AI_LAB_DAILY_LIMIT_STANDARD
}

/** ISO timestamp for the start of the current IST calendar day, expressed in UTC. */
export function startOfIstDayIso(now = new Date()): string {
  const ist = new Date(now.getTime() + IST_OFFSET_MIN * 60_000)
  const istMidnightUtcMs = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate())
  return new Date(istMidnightUtcMs - IST_OFFSET_MIN * 60_000).toISOString()
}

export async function countTodaysGenerations(supabase: SupabaseClient, storeId: string): Promise<number> {
  const { count } = await supabase
    .from("usage_log")
    .select("id", { count: "exact", head: true })
    .eq("store_id", storeId)
    .eq("action", AI_LAB_GENERATE_ACTION)
    .gte("created_at", startOfIstDayIso())

  return count ?? 0
}

export async function recordGeneration(
  supabase: SupabaseClient,
  storeId: string,
  metadata: Record<string, unknown>
): Promise<void> {
  await supabase.from("usage_log").insert({
    store_id: storeId,
    action: AI_LAB_GENERATE_ACTION,
    metadata,
  })
}

/** ISO timestamp for the start of the current IST calendar month, expressed in UTC. */
export function startOfIstMonthIso(now = new Date()): string {
  const ist = new Date(now.getTime() + IST_OFFSET_MIN * 60_000)
  const istMonthStartUtcMs = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1)
  return new Date(istMonthStartUtcMs - IST_OFFSET_MIN * 60_000).toISOString()
}

export async function countThisMonthsImages(supabase: SupabaseClient, storeId: string): Promise<number> {
  const { count } = await supabase
    .from("usage_log")
    .select("id", { count: "exact", head: true })
    .eq("store_id", storeId)
    .eq("action", AI_LAB_IMAGE_ACTION)
    .gte("created_at", startOfIstMonthIso())

  return count ?? 0
}

export async function recordImage(
  supabase: SupabaseClient,
  storeId: string,
  metadata: Record<string, unknown>
): Promise<void> {
  await supabase.from("usage_log").insert({
    store_id: storeId,
    action: AI_LAB_IMAGE_ACTION,
    metadata,
  })
}
