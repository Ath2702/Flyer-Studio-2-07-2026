import { NextResponse } from "next/server"

import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { requireAuth, requireStore } from "@/lib/server/request-guards"
import { getSupabaseAdmin } from "@/lib/supabase/admin"

// User-triggered downgrade escape hatch. It can only downgrade to starter/free.
async function switchToFree() {
  const auth = await requireAuth()
  if (!auth.ok) return auth.response

  const storeResult = await requireStore(auth.supabase, auth.user.id)
  if (!storeResult.ok) return storeResult.response

  // These are billing/account columns, locked from the user role by the
  // stores_protect_billing trigger. requireStore already confirmed the caller owns
  // this store, so this downgrade-only change is applied via the service-role
  // client (falls back to the user client in tests without a service key).
  const writer = getSupabaseAdmin() ?? auth.supabase
  const { error } = await writer
    .from("stores")
    .update({
      plan: "starter",
      plan_expires_at: null,
      account_status: "approved",
      trial_started_at: null,
      trial_expires_at: null,
      access_locked_at: null,
    })
    .eq("id", storeResult.store.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ success: true, plan: "starter", account_status: "approved" })
}

export const POST = withLogging(withNoStore(switchToFree))
