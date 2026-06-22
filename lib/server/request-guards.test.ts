import { describe, expect, it } from "vitest"

import { getClientIp, rateLimit, readJsonWithLimit } from "@/lib/server/request-guards"

describe("rateLimit", () => {
  it("allows requests up to the limit then blocks within the window", () => {
    const ns = `test-${Math.random()}`
    const key = "user-1"
    const opts = { limit: 3, windowMs: 60_000 }

    expect(rateLimit(ns, key, opts).limited).toBe(false)
    expect(rateLimit(ns, key, opts).limited).toBe(false)
    expect(rateLimit(ns, key, opts).limited).toBe(false)
    const blocked = rateLimit(ns, key, opts)
    expect(blocked.limited).toBe(true)
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0)
  })

  it("keys are isolated by namespace and key", () => {
    const opts = { limit: 1, windowMs: 60_000 }
    expect(rateLimit("ns-a", "k", opts).limited).toBe(false)
    expect(rateLimit("ns-b", "k", opts).limited).toBe(false) // different namespace, fresh budget
    expect(rateLimit("ns-a", "other", opts).limited).toBe(false) // different key, fresh budget
    expect(rateLimit("ns-a", "k", opts).limited).toBe(true) // ns-a/k already used
  })

  it("resets after the window elapses", () => {
    const ns = `reset-${Math.random()}`
    expect(rateLimit(ns, "k", { limit: 1, windowMs: 1 }).limited).toBe(false)
    // Window of 1ms — by the next call the bucket has expired.
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        expect(rateLimit(ns, "k", { limit: 1, windowMs: 1 }).limited).toBe(false)
        resolve()
      }, 5)
    })
  })
})

describe("readJsonWithLimit", () => {
  function req(body: string, headers?: Record<string, string>) {
    return new Request("http://test.local/x", { method: "POST", body, headers })
  }

  it("parses a valid JSON body within the cap", async () => {
    const result = await readJsonWithLimit<{ a: number }>(req(JSON.stringify({ a: 1 })), 1024)
    expect(result).toEqual({ ok: true, data: { a: 1 } })
  })

  it("returns 413 when the body exceeds the cap", async () => {
    const big = JSON.stringify({ a: "x".repeat(100) })
    const result = await readJsonWithLimit(req(big), 10)
    expect(result).toEqual({ ok: false, status: 413, error: "Request body too large" })
  })

  it("returns 413 up front when content-length exceeds the cap", async () => {
    const result = await readJsonWithLimit(req("{}", { "content-length": "9999" }), 10)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.status).toBe(413)
  })

  it("returns 400 for invalid JSON", async () => {
    const result = await readJsonWithLimit(req("{not json"), 1024)
    expect(result).toEqual({ ok: false, status: 400, error: "Invalid JSON body" })
  })

  it("returns 400 for an empty body", async () => {
    const result = await readJsonWithLimit(req("   "), 1024)
    expect(result).toEqual({ ok: false, status: 400, error: "Invalid JSON body" })
  })
})

describe("getClientIp", () => {
  it("uses the first x-forwarded-for entry", () => {
    const request = new Request("http://test.local/x", {
      headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" },
    })
    expect(getClientIp(request)).toBe("203.0.113.7")
  })

  it("falls back to 'unknown' when no proxy headers are present", () => {
    expect(getClientIp(new Request("http://test.local/x"))).toBe("unknown")
  })
})
