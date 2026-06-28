import { NextResponse } from "next/server"

import { publicShortCacheHeaders } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { getSupabaseAdmin } from "@/lib/supabase/admin"

const HEALTH_TIMEOUT_MS = 500

async function checkSupabase() {
  const supabase = getSupabaseAdmin()
  if (!supabase) return { ok: false, error: "admin_client_not_configured" }

  try {
    const timeout = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("health check timed out")), HEALTH_TIMEOUT_MS)
    })
    const result = await Promise.race([supabase.rpc("app_health_check"), timeout])
    if (result.error) return { ok: false, error: result.error.message }
    return { ok: result.data === true, error: null }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "health_check_failed" }
  }
}

async function health() {
  const supabase = await checkSupabase()
  const sentryDsnConfigured = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN)
  const sentryEnabled = process.env.NODE_ENV === "production" && sentryDsnConfigured

  const response = NextResponse.json({
    appVersion: (process.env.VERCEL_GIT_COMMIT_SHA || process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA || "local").slice(0, 12),
    sentry: {
      configured: sentryDsnConfigured,
      enabled: sentryEnabled,
    },
    supabase,
    checkedAt: new Date().toISOString(),
  })

  for (const [key, value] of Object.entries(publicShortCacheHeaders({ maxAge: 30, sMaxAge: 30, staleWhileRevalidate: 0 }))) {
    response.headers.set(key, value)
  }

  return response
}

export const GET = withLogging(health)
