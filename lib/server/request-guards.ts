import { NextResponse } from "next/server"

import { resolveAccountAccess, type AccountAccess } from "@/lib/server/account-gate"
import { isDevPreview } from "@/lib/server/env-guard"
import { getSupabaseAdmin } from "@/lib/supabase/admin"
import { getServerSupabase } from "@/lib/supabase/server"

export { isDevPreview }

// Shared request guards: Supabase-backed rate limiting with in-memory fallback
// + JSON body-size caps.
// Every expensive/public API route should use these so the 413/429 contract and
// the keying strategy are uniform across the app.
//
type Bucket = { count: number; resetAt: number }

const buckets = new Map<string, Bucket>()
const RATE_LIMIT_RPC_TIMEOUT_MS = 180

export type RateLimitResult = { limited: boolean; retryAfterSeconds: number }
type ServerSupabase = NonNullable<Awaited<ReturnType<typeof getServerSupabase>>>
type AuthUser = {
  id: string
  email?: string | null
  user_metadata?: Record<string, unknown> | null
}

export type AuthGuardResult =
  | { ok: true; supabase: ServerSupabase; user: AuthUser }
  | { ok: false; response: NextResponse }

export type StoreGuardResult<TStore extends { id: string } = { id: string }> =
  | { ok: true; store: TStore }
  | { ok: false; response: NextResponse }

export type AccountCapability = "canUseEditor" | "canExport" | "canDownload" | "canPreview"

function inMemoryRateLimit(
  namespace: string,
  key: string,
  options: { limit: number; windowMs: number }
): RateLimitResult {
  const now = Date.now()
  const id = `${namespace}:${key}`
  const current = buckets.get(id)

  if (!current || current.resetAt <= now) {
    buckets.set(id, { count: 1, resetAt: now + options.windowMs })
    return { limited: false, retryAfterSeconds: Math.ceil(options.windowMs / 1000) }
  }

  const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000))
  if (current.count >= options.limit) {
    return { limited: true, retryAfterSeconds }
  }

  current.count += 1
  return { limited: false, retryAfterSeconds }
}

function normalizeRpcRow(data: unknown): RateLimitResult | null {
  const row = Array.isArray(data) ? data[0] : data
  if (!row || typeof row !== "object") return null
  const record = row as Record<string, unknown>
  const retryAfterSeconds = Number(record.retry_after_seconds)
  return {
    limited: record.limited === true,
    retryAfterSeconds: Number.isFinite(retryAfterSeconds) ? Math.max(1, retryAfterSeconds) : 1,
  }
}

function reportRateLimitFallback(error: unknown) {
  if (process.env.NODE_ENV !== "production") return
  void import("@sentry/nextjs").then((Sentry) => {
    Sentry.captureException(error, {
      tags: { component: "rate_limit", fallback: "memory" },
    })
  }).catch(() => undefined)
}

/**
 * Fixed-window rate limit. `namespace` separates endpoints so one route's
 * traffic never consumes another's budget; `key` is the per-caller identity
 * (user id when authenticated, else client IP).
 */
export async function rateLimit(
  namespace: string,
  key: string,
  options: { limit: number; windowMs: number }
): Promise<RateLimitResult> {
  const supabase = getSupabaseAdmin()
  if (!supabase) return inMemoryRateLimit(namespace, key, options)

  try {
    const timeout = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("rate_limit_check timed out")), RATE_LIMIT_RPC_TIMEOUT_MS)
    })

    const response = await Promise.race([
      supabase.rpc("rate_limit_check", {
        namespace,
        key,
        limit_count: options.limit,
        window_ms: options.windowMs,
      }),
      timeout,
    ])

    if (response.error) throw new Error(response.error.message)
    const result = normalizeRpcRow(response.data)
    if (!result) throw new Error("rate_limit_check returned an invalid payload")
    return result
  } catch (error) {
    reportRateLimitFallback(error)
    return inMemoryRateLimit(namespace, key, options)
  }
}

/** Best-effort client IP from common proxy headers. */
export function getClientIp(request: Request): string {
  const headers = request.headers
  const forwarded = headers.get("x-forwarded-for")
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim()
    if (first) return first
  }
  return headers.get("x-real-ip") || headers.get("cf-connecting-ip") || "unknown"
}

export function rateLimitResponse(result: RateLimitResult): NextResponse {
  return NextResponse.json(
    { error: "Rate limit exceeded. Please slow down and try again." },
    { status: 429, headers: { "Retry-After": String(result.retryAfterSeconds) } }
  )
}

export async function requireAuth(): Promise<AuthGuardResult> {
  const supabase = await getServerSupabase()
  if (!supabase) {
    return { ok: false, response: NextResponse.json({ error: "Supabase not configured" }, { status: 500 }) }
  }

  const { data: userResult } = await supabase.auth.getUser()
  const user = userResult.user as AuthUser | null
  if (!user) {
    return { ok: false, response: NextResponse.json({ error: "Not authenticated" }, { status: 401 }) }
  }

  return { ok: true, supabase, user }
}

export async function requireStore<TStore extends { id: string } = { id: string }>(
  supabase: ServerSupabase,
  userId: string,
  select = "id"
): Promise<StoreGuardResult<TStore>> {
  const { data: store, error } = await supabase
    .from("stores")
    .select(select)
    .eq("owner_id", userId)
    .maybeSingle()

  if (error) {
    return { ok: false, response: NextResponse.json({ error: error.message }, { status: 500 }) }
  }
  if (!store) {
    return { ok: false, response: NextResponse.json({ error: "Store not found" }, { status: 404 }) }
  }

  return { ok: true, store: store as TStore }
}

function accountDeniedMessage(access: AccountAccess, capability: AccountCapability) {
  if (access.message) return access.message
  if (capability === "canExport" || capability === "canDownload") return "Please upgrade your plan to export flyers."
  if (capability === "canPreview") return "Your account cannot preview flyers right now."
  return "Please upgrade your plan to edit flyers."
}

export async function requireAccountCapability(
  supabase: ServerSupabase,
  userId: string,
  capability: AccountCapability,
  accountEmail?: string | null
): Promise<{ ok: true; access: AccountAccess } | { ok: false; response: NextResponse; access: AccountAccess | null }> {
  const access = await resolveAccountAccess(supabase, userId, { accountEmail })
  if (!access) {
    return {
      ok: false,
      access: null,
      response: NextResponse.json({ error: "Store not found" }, { status: 404 }),
    }
  }

  if (!access[capability]) {
    return {
      ok: false,
      access,
      response: NextResponse.json(
        { error: accountDeniedMessage(access, capability), accountAccess: access },
        { status: 403 }
      ),
    }
  }

  return { ok: true, access }
}

export type BodyReadResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 413; error: string }

/**
 * Bound a JSON request body before parsing so a single oversized payload cannot
 * exhaust memory. `maxChars` is compared against the buffered text length (UTF-16
 * code units), matching the existing convention in generate-template. A declared
 * Content-Length over the cap is rejected up front without buffering.
 */
export async function readJsonWithLimit<T = unknown>(
  request: Request,
  maxChars: number
): Promise<BodyReadResult<T>> {
  const declared = Number(request.headers.get("content-length") || "0")
  if (Number.isFinite(declared) && declared > maxChars) {
    return { ok: false, status: 413, error: "Request body too large" }
  }

  const text = await request.text()
  if (text.length > maxChars) {
    return { ok: false, status: 413, error: "Request body too large" }
  }
  if (!text.trim()) {
    return { ok: false, status: 400, error: "Invalid JSON body" }
  }

  try {
    return { ok: true, data: JSON.parse(text) as T }
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON body" }
  }
}
