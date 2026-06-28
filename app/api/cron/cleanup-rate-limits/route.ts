import { NextResponse } from "next/server"

import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { getSupabaseAdmin } from "@/lib/supabase/admin"

async function cleanupRateLimits(request: Request) {
  const expectedSecret = process.env.CRON_SECRET
  if (process.env.NODE_ENV === "production" || expectedSecret) {
    const authHeader = request.headers.get("authorization")
    if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
  }

  const supabase = getSupabaseAdmin()
  if (!supabase) {
    return NextResponse.json({ error: "Supabase admin client not configured" }, { status: 500 })
  }

  const { data, error } = await supabase.rpc("cleanup_rate_limit_events")
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true, deleted: Number(data ?? 0) })
}

export const GET = withLogging(withNoStore(cleanupRateLimits))
