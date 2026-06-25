import { NextResponse } from "next/server"
import { describe, expect, it } from "vitest"

import {
  NO_STORE_HEADERS,
  applyNoStore,
  noStoreHeaders,
  privateNoStoreJson,
  publicShortCacheJson,
  publicShortCacheHeaders,
  publicStaticAssetHeaders,
  withNoStore,
} from "@/lib/server/cache-control"

const EXPECTED_CACHE_CONTROL = "no-store, no-cache, must-revalidate, proxy-revalidate"

function expectNoStore(response: Response) {
  expect(response.headers.get("Cache-Control")).toBe(EXPECTED_CACHE_CONTROL)
  expect(response.headers.get("Pragma")).toBe("no-cache")
  expect(response.headers.get("Expires")).toBe("0")
}

describe("NO_STORE_HEADERS", () => {
  it("contains the full safety-first directive set", () => {
    expect(NO_STORE_HEADERS["Cache-Control"]).toBe(EXPECTED_CACHE_CONTROL)
    expect(NO_STORE_HEADERS.Pragma).toBe("no-cache")
    expect(NO_STORE_HEADERS.Expires).toBe("0")
  })

  it("is frozen so the shared constant cannot be mutated", () => {
    expect(Object.isFrozen(NO_STORE_HEADERS)).toBe(true)
  })
})

describe("noStoreHeaders", () => {
  it("returns a fresh, mutable copy each call", () => {
    const a = noStoreHeaders()
    const b = noStoreHeaders()
    expect(a).toEqual({ ...NO_STORE_HEADERS })
    expect(a).not.toBe(b)
    a["Cache-Control"] = "tampered"
    expect(noStoreHeaders()["Cache-Control"]).toBe(EXPECTED_CACHE_CONTROL)
  })
})

describe("applyNoStore", () => {
  it("stamps no-store headers onto an existing response and returns it", () => {
    const original = NextResponse.json({ ok: true })
    const result = applyNoStore(original)
    expect(result).toBe(original)
    expectNoStore(result)
  })

  it("works on redirect responses", () => {
    const redirect = NextResponse.redirect("https://example.test/login")
    applyNoStore(redirect)
    expectNoStore(redirect)
    expect(redirect.status).toBe(307)
  })
})

describe("privateNoStoreJson", () => {
  it("produces a JSON response that is never cached", async () => {
    const response = privateNoStoreJson({ secret: 1 }, { status: 403 })
    expect(response.status).toBe(403)
    expectNoStore(response)
    await expect(response.json()).resolves.toEqual({ secret: 1 })
  })
})

describe("withNoStore", () => {
  it("applies no-store to a successful response", async () => {
    const handler = withNoStore(async () => NextResponse.json({ ok: true }))
    const response = await handler()
    expectNoStore(response)
  })

  it("applies no-store to error responses too", async () => {
    const handler = withNoStore(async () =>
      NextResponse.json({ error: "nope" }, { status: 500 })
    )
    const response = await handler()
    expect(response.status).toBe(500)
    expectNoStore(response)
  })

  it("forwards arguments to the wrapped handler", async () => {
    const handler = withNoStore(async (req: Request, ctx: { id: string }) =>
      NextResponse.json({ url: req.url, id: ctx.id })
    )
    const response = await handler(new Request("https://example.test/x"), { id: "abc" })
    expectNoStore(response)
    await expect(response.json()).resolves.toEqual({ url: "https://example.test/x", id: "abc" })
  })

  it("supports synchronous handlers", async () => {
    const handler = withNoStore(() => NextResponse.json({ ok: true }))
    const response = await handler()
    expectNoStore(response)
  })
})

describe("public short cache helpers", () => {
  it("defaults to the Phase 2 conservative browser/CDN/SWR policy", () => {
    expect(publicShortCacheHeaders()["Cache-Control"]).toBe(
      "public, max-age=60, s-maxage=300, stale-while-revalidate=600"
    )
  })

  it("honours explicit max-age, s-maxage and stale-while-revalidate", () => {
    expect(
      publicShortCacheHeaders({ maxAge: 30, sMaxAge: 300, staleWhileRevalidate: 600 })[
        "Cache-Control"
      ]
    ).toBe("public, max-age=30, s-maxage=300, stale-while-revalidate=600")
  })

  it("never emits no-store directives (it is the opposite contract)", () => {
    expect(publicShortCacheHeaders({ maxAge: 120 })["Cache-Control"]).not.toContain("no-store")
  })

  it("produces JSON responses with the public short-cache header", async () => {
    const response = publicShortCacheJson({ templates: 2 })
    expect(response.headers.get("Cache-Control")).toBe(
      "public, max-age=60, s-maxage=300, stale-while-revalidate=600"
    )
    await expect(response.json()).resolves.toEqual({ templates: 2 })
  })

  it("keeps static public asset caching separate from JSON metadata", () => {
    expect(publicStaticAssetHeaders()["Cache-Control"]).toBe(
      "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400"
    )
  })
})
