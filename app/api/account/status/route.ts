import { privateShortCacheJson } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { requireAuth } from "@/lib/server/request-guards"
import { resolveAccountAccess } from "@/lib/server/account-gate"

// Account access is private user data, but a short browser-only cache keeps
// editor opens from paying the Supabase round-trip repeatedly.
async function getAccountStatus() {
  const auth = await requireAuth()
  if (!auth.ok) return auth.response

  const access = await resolveAccountAccess(auth.supabase, auth.user.id, { accountEmail: auth.user.email })
  if (!access) return privateShortCacheJson({ error: "Store not found" }, { status: 404 })

  return privateShortCacheJson(access)
}

export const GET = withLogging(getAccountStatus)
