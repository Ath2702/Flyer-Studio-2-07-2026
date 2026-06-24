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

const EXPECTED_CACHE_CONTROL = "no-store, no-cache, must-revalidate, proxy-revalidate"

function expectNoStore(response: Response) {
  expect(response.headers.get("Cache-Control")).toBe(EXPECTED_CACHE_CONTROL)
  expect(response.headers.get("Pragma")).toBe("no-cache")
  expect(response.headers.get("Expires")).toBe("0")
}

describe("no-store headers on private / dynamic routes", () => {
  it("GET /api/credits/check (user credits)", async () => {
    expectNoStore(await creditsCheckGET())
  })

  it("POST /api/credits/use (credit mutation)", async () => {
    expectNoStore(await creditsUsePOST())
  })

  it("GET /api/baskets (user baskets list)", async () => {
    expectNoStore(await basketsGET())
  })

  it("POST /api/baskets (basket create)", async () => {
    const req = new Request("http://localhost/api/baskets", { method: "POST" })
    expectNoStore(await basketsPOST(req))
  })

  it("POST /api/flyers/create (flyer mutation)", async () => {
    const req = new Request("http://localhost/api/flyers/create", { method: "POST" })
    expectNoStore(await flyersCreatePOST(req))
  })

  it("GET /api/image-bank/library (user-owned derived data)", async () => {
    const req = new Request("http://localhost/api/image-bank/library")
    expectNoStore(await imageLibraryGET(req))
  })

  it("POST /api/remove-bg (paid API + private upload)", async () => {
    const req = new Request("http://localhost/api/remove-bg", { method: "POST" })
    expectNoStore(await removeBgPOST(req))
  })

  it("POST /api/generate-template (AI generation)", async () => {
    const req = new NextRequest("http://localhost/api/generate-template", { method: "POST" })
    expectNoStore(await generateTemplatePOST(req))
  })

  it("GET /auth/callback (session-bearing redirect)", async () => {
    const req = new Request("http://localhost/auth/callback")
    expectNoStore(await authCallbackGET(req))
  })
})

describe("no-store headers on public-candidate routes (Phase 1: not cached)", () => {
  it("GET /api/image-bank/search", async () => {
    const req = new Request("http://localhost/api/image-bank/search?q=milk")
    expectNoStore(await imageSearchGET(req))
  })

  it("GET /api/image-bank/facets", async () => {
    const req = new Request("http://localhost/api/image-bank/facets")
    expectNoStore(await imageFacetsGET(req))
  })
})
