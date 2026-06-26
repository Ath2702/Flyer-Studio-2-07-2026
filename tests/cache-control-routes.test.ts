import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

// Force every route under test down its "Supabase not configured" early-return
// path. That exercises the REAL wrapped handler exports end-to-end without a DB,
// and proves the no-store headers are present on whatever response comes back.
vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: () => null,
}))

// Ensure the dev-preview auth bypass is off so routes don't skip auth in tests.
beforeEach(() => {
  delete process.env.NEXT_PUBLIC_DEV_PREVIEW
})

import { GET as creditsCheckGET } from "@/app/api/credits/check/route"
import { POST as creditsUsePOST } from "@/app/api/credits/use/route"
import { GET as basketsGET, POST as basketsPOST } from "@/app/api/baskets/route"
import { POST as flyersCreatePOST } from "@/app/api/flyers/create/route"
import { GET as imageLibraryGET } from "@/app/api/image-bank/library/route"
import { GET as imageSearchGET } from "@/app/api/image-bank/search/route"
import { GET as imageFacetsGET } from "@/app/api/image-bank/facets/route"
import { POST as removeBgPOST } from "@/app/api/remove-bg/route"
import { POST as generateTemplatePOST } from "@/app/api/generate-template/route"
import { GET as authCallbackGET } from "@/app/auth/callback/route"
import { getCachePolicyForRoute } from "@/lib/server/cache-policy"
import { publicShortCacheHeaders } from "@/lib/server/cache-control"

const EXPECTED_CACHE_CONTROL = "no-store, no-cache, must-revalidate, proxy-revalidate"

function expectNoStore(response: Response) {
  expect(response.headers.get("Cache-Control")).toBe(EXPECTED_CACHE_CONTROL)
  expect(response.headers.get("Pragma")).toBe("no-cache")
  expect(response.headers.get("Expires")).toBe("0")
}

function expectNotPublicCached(response: Response) {
  expect(response.headers.get("Cache-Control")).not.toBe(publicShortCacheHeaders()["Cache-Control"])
  expect(response.headers.get("Cache-Control")).not.toMatch(/\bpublic\b/)
}

describe("no-store headers on private / dynamic routes", () => {
  it("GET /api/credits/check (user credits)", async () => {
    const response = await creditsCheckGET()
    expectNoStore(response)
    expectNotPublicCached(response)
  })

  it("POST /api/credits/use (credit mutation)", async () => {
    const response = await creditsUsePOST()
    expectNoStore(response)
    expectNotPublicCached(response)
  })

  it("GET /api/baskets (user baskets list)", async () => {
    const response = await basketsGET()
    expectNoStore(response)
    expectNotPublicCached(response)
  })

  it("POST /api/baskets (basket create)", async () => {
    const req = new Request("http://localhost/api/baskets", { method: "POST" })
    const response = await basketsPOST(req)
    expectNoStore(response)
    expectNotPublicCached(response)
  })

  it("POST /api/flyers/create (flyer mutation)", async () => {
    const req = new Request("http://localhost/api/flyers/create", { method: "POST" })
    const response = await flyersCreatePOST(req)
    expectNoStore(response)
    expectNotPublicCached(response)
  })

  it("GET /api/image-bank/library (user-owned derived data)", async () => {
    const req = new Request("http://localhost/api/image-bank/library")
    const response = await imageLibraryGET(req)
    expectNoStore(response)
    expectNotPublicCached(response)
  })

  it("POST /api/remove-bg (paid API + private upload)", async () => {
    const req = new Request("http://localhost/api/remove-bg", { method: "POST" })
    const response = await removeBgPOST(req)
    expectNoStore(response)
    expectNotPublicCached(response)
  })

  it("POST /api/generate-template (AI generation)", async () => {
    const req = new NextRequest("http://localhost/api/generate-template", { method: "POST" })
    const response = await generateTemplatePOST(req)
    expectNoStore(response)
    expectNotPublicCached(response)
  })

  it("GET /auth/callback (session-bearing redirect)", async () => {
    const req = new Request("http://localhost/auth/callback")
    const response = await authCallbackGET(req)
    expectNoStore(response)
    expectNotPublicCached(response)
  })

  it("policy map never classifies private routes as public short cache", () => {
    const privateRoutes = [
      "/api/credits/check",
      "/api/credits/use",
      "/api/baskets",
      "/api/baskets/[id]",
      "/api/baskets/[id]/items",
      "/api/flyers/create",
      "/api/flyers/[id]/render",
      "/api/inventory/bulk-insert",
      "/api/image-bank/library",
      "/api/remove-bg",
      "/api/generate-template",
      "/api/templates/palette-from-hero",
      "/api/pos/v1/products",
      "/auth/callback",
    ]

    for (const route of privateRoutes) {
      expect(getCachePolicyForRoute(route), route).toBe("private_no_store")
    }
  })
})

describe("no-store headers on public-candidate routes (Phase 1: not cached)", () => {
  it("GET /api/image-bank/search", async () => {
    const req = new Request("http://localhost/api/image-bank/search?q=milk")
    const response = await imageSearchGET(req)
    expectNoStore(response)
    expectNotPublicCached(response)
  })

  it("GET /api/image-bank/facets", async () => {
    const req = new Request("http://localhost/api/image-bank/facets")
    const response = await imageFacetsGET(req)
    expectNoStore(response)
    expectNotPublicCached(response)
  })

  it("policy map keeps unproven image-bank API routes out of public short cache", () => {
    expect(getCachePolicyForRoute("/api/image-bank/search")).toBe("client_session_cache_only")
    expect(getCachePolicyForRoute("/api/image-bank/facets")).toBe("client_session_cache_only")
  })
})
