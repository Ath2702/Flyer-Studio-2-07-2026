import { NextResponse } from "next/server"

import { matchImageBank } from "@/lib/matching"
import { imageBank } from "@/lib/sample-data"
import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import {
  getClientIp,
  isDevPreview,
  rateLimit,
  rateLimitResponse,
  readJsonWithLimit,
  requireAccountCapability,
} from "@/lib/server/request-guards"
import { getServerSupabase } from "@/lib/supabase/server"

// Pure in-memory matching (no paid call/secrets), but still require auth and bound the
// payload so an anonymous caller can't spam large arrays.
const MAX_ITEMS = 500
const MAX_BODY_CHARS = 256 * 1024

// Auth-gated matching over caller-supplied product names — never cache.
async function matchImages(request: Request) {
  let rateKey = getClientIp(request)
  if (!isDevPreview()) {
    const supabase = await getServerSupabase()
    if (!supabase) return NextResponse.json({ error: "Supabase not configured" }, { status: 500 })
    const { data: userResult } = await supabase.auth.getUser()
    if (!userResult.user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    const account = await requireAccountCapability(supabase, userResult.user.id, "canPreview", userResult.user.email)
    if (!account.ok) return account.response
    rateKey = userResult.user.id
  }

  const limited = await rateLimit("match-images", rateKey, { limit: 30, windowMs: 60_000 })
  if (limited.limited) return rateLimitResponse(limited)

  const parsed = await readJsonWithLimit<unknown>(request, MAX_BODY_CHARS)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status })
  const body = parsed.data
  if (!Array.isArray(body)) {
    return NextResponse.json({ error: "Expected an array of products" }, { status: 400 })
  }

  const items = body
    .filter((entry): entry is { name: string; sku?: string } => Boolean(entry) && typeof entry.name === "string")
    .slice(0, MAX_ITEMS)

  return NextResponse.json(matchImageBank(items, imageBank))
}

export const POST = withLogging(withNoStore(matchImages))
