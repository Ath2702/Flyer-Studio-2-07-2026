import { NextResponse } from "next/server"

import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { requireAccountCapability, requireAuth } from "@/lib/server/request-guards"
import { resolveCreditsForUser } from "@/lib/credits"

// User-owned credit/plan state — never cache.
async function getCredits() {
  const auth = await requireAuth()
  if (!auth.ok) return auth.response

  const account = await requireAccountCapability(auth.supabase, auth.user.id, "canPreview", auth.user.email)
  if (!account.ok) return account.response

  const state = await resolveCreditsForUser(auth.supabase, auth.user.id)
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

export const GET = withLogging(withNoStore(getCredits))
