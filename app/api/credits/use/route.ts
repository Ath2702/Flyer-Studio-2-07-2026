import { NextResponse } from "next/server"

import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { consumeCredit } from "@/lib/credits"
import { getServerSupabase } from "@/lib/supabase/server"

// Mutates credit balance — never cache.
async function consumeCreditHandler() {
  const supabase = await getServerSupabase()
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 })
  }

  const { data: userResult } = await supabase.auth.getUser()
  const user = userResult.user
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  }

  const result = await consumeCredit(supabase, user.id)

  if (!result.ok) {
    if (result.reason === "not_found") {
      return NextResponse.json({ error: "Store not found" }, { status: 404 })
    }
    return NextResponse.json(
      { error: "Upgrade your plan to export more flyers this month", state: result.state },
      { status: 403 }
    )
  }

  return NextResponse.json({ success: true, watermark: result.state.watermark })
}

export const POST = withLogging(withNoStore(consumeCreditHandler))
