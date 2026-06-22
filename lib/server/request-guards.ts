import { NextResponse } from "next/server"

import { isDevPreview } from "@/lib/server/env-guard"

export { isDevPreview }

// Shared, edge-safe request guards: in-memory rate limiting + JSON body-size caps.
// Every expensive/public API route should use these so the 413/429 contract and
// the keying strategy are uniform across the app.
//
// PRODUCTION LIMITATION (documented, not hidden): the rate-limit counters live in
// process memory. They reset on deploy/restart and are NOT shared across
// serverless instances, so traffic spread across instances can exceed a limit.
// They still stop the common single-client abuse case and give every route a
// consistent guard. For real production hardening, back `rateLimit()` with a
// shared store (Supabase `rate_limit_events` table/RPC or Redis). See
// artifacts/security-audit-pre-deploy/security-report.md for the migration plan.

type Bucket = { count: number; resetAt: number }

const buckets = new Map<string, Bucket>()

export type RateLimitResult = { limited: boolean; retryAfterSeconds: number }

/**
 * Fixed-window in-memory rate limit. `namespace` separates endpoints so one
 * route's traffic never consumes another's budget; `key` is the per-caller
 * identity (user id when authenticated, else client IP).
 */
export function rateLimit(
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
