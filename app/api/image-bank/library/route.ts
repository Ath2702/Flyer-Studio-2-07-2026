import { NextResponse } from "next/server"

import { withNoStore } from "@/lib/server/cache-control"
import { getClientIp, rateLimit, rateLimitResponse } from "@/lib/server/request-guards"
import { getServerSupabase } from "@/lib/supabase/server"

// Returns image_bank items the current user has previously used in any basket.
// Derived from the caller's own baskets — user-owned, never cache.
async function getUserImageLibrary(request: Request) {
  const supabase = await getServerSupabase()
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 })
  }

  const { data: userResult } = await supabase.auth.getUser()
  const user = userResult.user
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  }

  // Per-user limit (fall back to IP) — the handler fans out to several queries.
  const limit429 = rateLimit("image-bank-library", user.id || getClientIp(request), { limit: 60, windowMs: 60_000 })
  if (limit429.limited) return rateLimitResponse(limit429)

  const { data: store } = await supabase
    .from("stores")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle()

  if (!store) {
    return NextResponse.json({ results: [], count: 0 })
  }

  const { data: baskets } = await supabase
    .from("baskets")
    .select("id")
    .eq("store_id", store.id)

  const basketIds = (baskets ?? []).map((b: { id: string }) => b.id)
  if (basketIds.length === 0) {
    return NextResponse.json({ results: [], count: 0 })
  }

  const { data: items, error } = await supabase
    .from("basket_items")
    .select("image_bank_id")
    .in("basket_id", basketIds)
    .not("image_bank_id", "is", null)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const uniqueIds = Array.from(new Set((items ?? []).map((row: Record<string, unknown>) => row.image_bank_id as string)))
  if (uniqueIds.length === 0) {
    return NextResponse.json({ results: [], count: 0 })
  }

  const { data: results, error: bankError } = await supabase
    .from("image_bank")
    .select("id, canonical_name, display_name, brand, category, image_url, thumb_url, variants")
    .in("id", uniqueIds)

  if (bankError) {
    return NextResponse.json({ error: bankError.message }, { status: 500 })
  }

  return NextResponse.json({
    results: results ?? [],
    count: results?.length ?? 0,
  })
}

export const GET = withNoStore(getUserImageLibrary)
