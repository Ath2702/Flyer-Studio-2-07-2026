import { NextResponse } from "next/server"

// Cache-Control foundation (Phase 1 safety, Phase 2 public catalog opt-in).
//
// Private/dynamic responses stay explicitly uncacheable. Public helpers below
// are opt-in only for routes/assets proven to have no cookie/session/user data.

/**
 * The canonical "never cache this" header set. Belt-and-suspenders on purpose:
 * - `Cache-Control` covers modern browsers, proxies and CDNs.
 * - `Pragma`/`Expires` cover legacy HTTP/1.0 intermediaries that ignore
 *   `Cache-Control`.
 */
export const NO_STORE_HEADERS: Readonly<Record<string, string>> = Object.freeze({
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
  Pragma: "no-cache",
  Expires: "0",
})

/** A fresh, mutable copy of the no-store headers for spreading into a response init. */
export function noStoreHeaders(): Record<string, string> {
  return { ...NO_STORE_HEADERS }
}

/**
 * Stamp the no-store header set onto an existing response and return it.
 * Works for both `NextResponse` and plain `Response` (including redirects),
 * and covers every code path a handler can return when used via `withNoStore`.
 */
export function applyNoStore<T extends Response>(response: T): T {
  for (const [key, value] of Object.entries(NO_STORE_HEADERS)) {
    response.headers.set(key, value)
  }
  return response
}

/**
 * Build a JSON response that must never be cached. Use for API JSON that is
 * user-owned or otherwise private. Caller-supplied headers in `init` win over
 * nothing here — no-store is always enforced last so it cannot be overridden by
 * accident.
 */
export function privateNoStoreJson(
  data: unknown,
  init?: ResponseInit
): NextResponse {
  const response = NextResponse.json(data, init)
  return applyNoStore(response)
}

/**
 * Wrap an App Router route handler so every response it returns — success,
 * client error, server error, redirect — carries the no-store headers. The
 * handler's parameter and context types are preserved so Next.js route type
 * validation still applies.
 */
export function withNoStore<H extends (...args: never[]) => Response | Promise<Response>>(
  handler: H
): (...args: Parameters<H>) => Promise<Response> {
  return async (...args: Parameters<H>): Promise<Response> => {
    const response = await handler(...args)
    return applyNoStore(response)
  }
}

export type PublicShortCacheOptions = {
  /** Browser cache lifetime in seconds. */
  maxAge?: number
  /** Shared (CDN/proxy) cache lifetime in seconds. Defaults to `maxAge`. */
  sMaxAge?: number
  /** How long a stale response may be served while revalidating, in seconds. */
  staleWhileRevalidate?: number
}

/**
 * Phase 2 public catalog only; do not apply broadly. Returns `public` short-cache headers for
 * a route that has been PROVEN to:
 *   1. have no user/session/cookie dependency,
 *   2. return only public/system rows (no user-owned rows),
 *   3. expose no private storage URLs, and
 *   4. carry no cross-user leakage risk.
 *
 * The safe default everywhere else is `no-store`.
 */
export function publicShortCacheHeaders(
  options: PublicShortCacheOptions = {}
): Record<string, string> {
  const maxAge = Math.max(0, Math.floor(options.maxAge ?? 60))
  const sMaxAge = Math.max(0, Math.floor(options.sMaxAge ?? 300))
  const swr = Math.max(0, Math.floor(options.staleWhileRevalidate ?? 600))

  const directives = [`public`, `max-age=${maxAge}`, `s-maxage=${sMaxAge}`]
  if (swr > 0) directives.push(`stale-while-revalidate=${swr}`)

  return { "Cache-Control": directives.join(", ") }
}

export function publicShortCacheJson(
  data: unknown,
  init?: ResponseInit,
  options?: PublicShortCacheOptions
): NextResponse {
  const response = NextResponse.json(data, init)
  for (const [key, value] of Object.entries(publicShortCacheHeaders(options))) {
    response.headers.set(key, value)
  }
  return response
}

export function publicStaticAssetHeaders(
): Record<string, string> {
  return { "Cache-Control": "public, max-age=31536000, immutable" }
}

export function privateShortCacheHeaders(maxAge = 30): Record<string, string> {
  return { "Cache-Control": `private, max-age=${Math.max(0, Math.floor(maxAge))}` }
}

export function privateShortCacheJson(
  data: unknown,
  init?: ResponseInit,
  maxAge?: number
): NextResponse {
  const response = NextResponse.json(data, init)
  for (const [key, value] of Object.entries(privateShortCacheHeaders(maxAge))) {
    response.headers.set(key, value)
  }
  return response
}
