import { NextResponse } from "next/server"

import { resolveCreditsForUser } from "@/lib/credits"
import { getServerSupabase } from "@/lib/supabase/server"

export async function GET() {
  const supabase = await getServerSupabase()
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 })
  }

  const { data: userResult } = await supabase.auth.getUser()
  const user = userResult.user
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  }

  const state = await resolveCreditsForUser(supabase, user.id)
  if (!state) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 })
  }

  return NextResponse.json({
    plan: state.plan,
    creditsUsed: state.creditsUsed,
    creditsRemaining: state.creditsRemaining === Infinity ? null : state.creditsRemaining,
    canExport: state.canExport,
    watermark: state.watermark,
    planExpiresAt: state.planExpiresAt,
  })
}
