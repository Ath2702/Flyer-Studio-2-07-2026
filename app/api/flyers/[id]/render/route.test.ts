import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/flyers/[id]/render/route"

const supabaseMocks = vi.hoisted(() => ({
  getServerSupabase: vi.fn(),
}))

const accountGateMocks = vi.hoisted(() => ({
  resolveAccountAccess: vi.fn(),
}))

vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: supabaseMocks.getServerSupabase,
}))

vi.mock("@/lib/server/account-gate", () => ({
  resolveAccountAccess: accountGateMocks.resolveAccountAccess,
}))

describe("flyer render route", () => {
  const originalDevPreview = process.env.NEXT_PUBLIC_DEV_PREVIEW

  beforeEach(() => {
    vi.restoreAllMocks()
    supabaseMocks.getServerSupabase.mockReset()
    accountGateMocks.resolveAccountAccess.mockReset()
    accountGateMocks.resolveAccountAccess.mockResolvedValue({
      status: "active",
      canUseEditor: true,
      canExport: true,
      canDownload: true,
      canPreview: true,
      trialCreditsRemaining: 0,
      trialDaysRemaining: 0,
      lockoutCountdownDays: 0,
    })
    delete process.env.NEXT_PUBLIC_DEV_PREVIEW
  })

  afterEach(() => {
    process.env.NEXT_PUBLIC_DEV_PREVIEW = originalDevPreview
  })

  function requestBody(body: unknown) {
    return new Request("http://test.local/api/flyers/flyer-1/render", {
      method: "POST",
      body: JSON.stringify(body),
    })
  }

  function params(id = "flyer-1"): { params: Promise<{ id: string }> } {
    return { params: Promise.resolve({ id }) }
  }

  function mockSupabase({
    user = { id: "user-1" },
    flyer = { id: "flyer-1", stores: { owner_id: "user-1" } },
  }: {
    user?: { id: string } | null
    flyer?: { id: string; stores?: { owner_id?: string } } | null
  } = {}) {
    const flyersQuery = {
      select: vi.fn(() => flyersQuery),
      eq: vi.fn(() => flyersQuery),
      maybeSingle: vi.fn(async () => ({ data: flyer, error: null })),
    }
    supabaseMocks.getServerSupabase.mockReturnValue({
      auth: { getUser: vi.fn(async () => ({ data: { user } })) },
      from: vi.fn((table: string) => {
        if (table !== "flyers") throw new Error(`Unexpected table ${table}`)
        return flyersQuery
      }),
    })
    return { flyersQuery }
  }

  it("rejects unauthenticated render requests by default", async () => {
    mockSupabase({ user: null })

    const response = await POST(requestBody({ png_base64: "data:image/png;base64,abc" }), params())

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "Not authenticated" })
  })

  it("rejects render requests for flyers owned by another user", async () => {
    mockSupabase({ flyer: { id: "flyer-1", stores: { owner_id: "user-2" } } })

    const response = await POST(requestBody({ png_base64: "data:image/png;base64,abc" }), params())

    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toEqual({ error: "Forbidden" })
  })

  it("accepts render requests for a flyer owned by the authenticated user", async () => {
    const { flyersQuery } = mockSupabase()

    const response = await POST(requestBody({ png_base64: "data:image/png;base64,abc" }), params())

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      flyer_id: "flyer-1",
      png_url: "data:image/png;base64,abc",
      pdf_url: null,
    })
    expect(flyersQuery.eq).toHaveBeenCalledWith("id", "flyer-1")
  })

  it("rate limits repeated render requests for the same user", async () => {
    mockSupabase({ user: { id: "rate-user" }, flyer: { id: "flyer-1", stores: { owner_id: "rate-user" } } })

    let limited = false
    for (let index = 0; index < 35; index += 1) {
      const response = await POST(requestBody({ png_base64: "data:image/png;base64,abc" }), params())
      if (response.status === 429) {
        limited = true
        await expect(response.json()).resolves.toEqual({
          error: "Rate limit exceeded. Please slow down and try again.",
        })
        break
      }
    }

    expect(limited).toBe(true)
  })

  it("allows local dev preview render requests without auth when the explicit bypass flag is enabled", async () => {
    process.env.NEXT_PUBLIC_DEV_PREVIEW = "1"
    supabaseMocks.getServerSupabase.mockReturnValue(null)

    const response = await POST(requestBody({ png_base64: "data:image/png;base64,abc" }), params())

    expect(response.status).toBe(200)
    expect(supabaseMocks.getServerSupabase).not.toHaveBeenCalled()
  })

  it("rejects invalid or oversized render payloads", async () => {
    mockSupabase()

    const missing = await POST(requestBody({}), params())
    expect(missing.status).toBe(400)

    const oversized = await POST(requestBody({ png_base64: "a".repeat(8_000_001) }), params("flyer-oversized"))
    expect(oversized.status).toBe(413)
    await expect(oversized.json()).resolves.toEqual({ error: "png_base64 is too large" })
  })
})
