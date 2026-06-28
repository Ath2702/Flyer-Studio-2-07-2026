import { NextResponse } from "next/server"

import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { requireAuth } from "@/lib/server/request-guards"
import { resolveAccountAccess } from "@/lib/server/account-gate"

// Account access is server-authoritative and must never be cached.
async function getAccountStatus() {
  const auth = await requireAuth()
  if (!auth.ok) return auth.response

  const access = await resolveAccountAccess(auth.supabase, auth.user.id, { accountEmail: auth.user.email })
  if (!access) return NextResponse.json({ error: "Store not found" }, { status: 404 })

  return NextResponse.json(access)
}

export const GET = withLogging(withNoStore(getAccountStatus))
