import { NextResponse } from "next/server"

import { resolveImageBankThumbnailUrl } from "@/lib/image-bank-thumbnails"
import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { getClientIp, rateLimit, rateLimitResponse, requireAccountCapability } from "@/lib/server/request-guards"
import { getServerSupabase } from "@/lib/supabase/server"

type ServerSupabase = NonNullable<Awaited<ReturnType<typeof getServerSupabase>>>

type ImageLibraryPayload = {
  results: Array<Record<string, unknown>>
  count: number
}

function normalizeImageLibraryRows(rows: Array<Record<string, unknown>> | null | undefined) {
  return (rows ?? []).map((row) => ({
    ...row,
    thumb_url: resolveImageBankThumbnailUrl(
      typeof row.thumb_url === "string" ? row.thumb_url : null,
      typeof row.image_url === "string" ? row.image_url : null
    ),
  }))
}

async function loadUserImageLibraryRows(
  supabase: ServerSupabase,
  userId: string
): Promise<ImageLibraryPayload> {
  const { data: store } = await supabase
    .from("stores")
    .select("id")
    .eq("owner_id", userId)
    .maybeSingle()

  if (!store) return { results: [], count: 0 }

  const { data: baskets } = await supabase
    .from("baskets")
    .select("id")
    .eq("store_id", store.id)

  const basketIds = (baskets ?? []).map((b: { id: string }) => b.id)
  if (basketIds.length === 0) return { results: [], count: 0 }

  const { data: items, error } = await supabase
    .from("basket_items")
    .select("image_bank_id")
    .in("basket_id", basketIds)
    .not("image_bank_id", "is", null)

  if (error) throw new Error(error.message)

  const uniqueIds = Array.from(
    new Set((items ?? []).map((row: Record<string, unknown>) => row.image_bank_id as string))
  )
  if (uniqueIds.length === 0) return { results: [], count: 0 }

  const { data: results, error: bankError } = await supabase
    .from("image_bank")
    .select("id, canonical_name, display_name, brand, category, image_url, thumb_url, variants")
    .in("id", uniqueIds)

  if (bankError) throw new Error(bankError.message)

  const normalizedResults = normalizeImageLibraryRows(results as Array<Record<string, unknown>> | null)

  return {
    results: normalizedResults,
    count: normalizedResults.length,
  }
}

// User-derived image_bank rows are private and must read live from Supabase for
// launch; the Redis cache-aside helper stays dormant until the August scale pass.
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

  const account = await requireAccountCapability(supabase, user.id, "canPreview", user.email)
  if (!account.ok) return account.response

  const limit429 = await rateLimit("image-bank-library", user.id || getClientIp(request), { limit: 60, windowMs: 60_000 })
  if (limit429.limited) return rateLimitResponse(limit429)

  try {
    const payload = await loadUserImageLibraryRows(supabase, user.id)
    const normalizedPayload = {
      results: normalizeImageLibraryRows(payload.results),
      count: payload.count,
    }
    return NextResponse.json(normalizedPayload)
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Library failed" },
      { status: 500 }
    )
  }
}

export const GET = withLogging(withNoStore(getUserImageLibrary))
