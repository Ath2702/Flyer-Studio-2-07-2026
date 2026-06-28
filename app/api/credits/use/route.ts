import { NextResponse } from "next/server"

import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { requireAccountCapability, requireAuth } from "@/lib/server/request-guards"
import { consumeCredit } from "@/lib/credits"
import { isUnlimitedDemoAccount } from "@/lib/billing/demo-account"

// Mutates credit balance — never cache.
async function consumeCreditHandler() {
  const auth = await requireAuth()
  if (!auth.ok) return auth.response

  if (isUnlimitedDemoAccount(auth.user.email)) {
    return NextResponse.json({ success: true, watermark: false })
  }

  const account = await requireAccountCapability(auth.supabase, auth.user.id, "canExport", auth.user.email)
  if (!account.ok) return account.response

  const result = await consumeCredit(auth.supabase, auth.user.id)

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
