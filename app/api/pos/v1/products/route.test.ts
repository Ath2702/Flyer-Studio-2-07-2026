import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/pos/v1/products/route"
import { matchImageBank } from "@/lib/matching"
import { resolveAccountAccess } from "@/lib/server/account-gate"

const supabaseMocks = vi.hoisted(() => ({
  getServerSupabase: vi.fn(),
}))

vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: supabaseMocks.getServerSupabase,
}))
vi.mock("@/lib/server/account-gate", () => ({ resolveAccountAccess: vi.fn() }))

vi.mock("@/lib/sample-data", () => ({
  imageBank: [{ id: "image-1", canonical_name: "tomato", display_name: "Tomato", image_url: "/tomato.png" }],
}))

vi.mock("@/lib/matching", () => ({
  matchImageBank: vi.fn(() => [{ name: "Tomato", sku: "TOM-1", image_url: "/tomato.png", score: 1 }]),
}))

describe("POS products route", () => {
  const originalDevPreview = process.env.NEXT_PUBLIC_DEV_PREVIEW

  beforeEach(() => {
    vi.restoreAllMocks()
    supabaseMocks.getServerSupabase.mockReset()
    vi.mocked(resolveAccountAccess).mockReset()
    vi.mocked(resolveAccountAccess).mockResolvedValue({
      status: "active",
      canUseEditor: true,
      canExport: true,
      canDownload: true,
      canPreview: true,
      trialCreditsRemaining: 0,
      trialDaysRemaining: 0,
      lockoutCountdownDays: 0,
    })
    vi.mocked(matchImageBank).mockReturnValue([{ name: "Tomato", sku: "TOM-1", image_url: "/tomato.png", score: 1 }])
    delete process.env.NEXT_PUBLIC_DEV_PREVIEW
  })

  afterEach(() => {
    process.env.NEXT_PUBLIC_DEV_PREVIEW = originalDevPreview
  })

  function requestBody(body: unknown) {
    return new Request("http://test.local/api/pos/v1/products", {
      method: "POST",
      body: JSON.stringify(body),
    })
  }

  function mockSupabase({
    user = { id: "user-1" },
    store = { id: "store-1", owner_id: "user-1" },
  }: {
    user?: { id: string } | null
    store?: { id: string; owner_id?: string } | null
  } = {}) {
    const storesQuery = {
      select: vi.fn(() => storesQuery),
      eq: vi.fn(() => storesQuery),
      maybeSingle: vi.fn(async () => ({ data: store, error: null })),
    }
    supabaseMocks.getServerSupabase.mockReturnValue({
      auth: { getUser: vi.fn(async () => ({ data: { user } })) },
      from: vi.fn((table: string) => {
        if (table !== "stores") throw new Error(`Unexpected table ${table}`)
        return storesQuery
      }),
    })
    return { storesQuery }
  }

  it("rejects unauthenticated POS product requests by default", async () => {
    mockSupabase({ user: null })

    const response = await POST(requestBody({ store_id: "store-1", products: [{ name: "Tomato" }] }))

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "Not authenticated" })
  })

  it("rejects POS product requests for stores owned by another user", async () => {
    mockSupabase({ store: { id: "store-2", owner_id: "user-2" } })

    const response = await POST(requestBody({ store_id: "store-2", products: [{ name: "Tomato" }] }))

    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toEqual({ error: "Forbidden" })
    expect(matchImageBank).not.toHaveBeenCalled()
  })

  it("accepts POS product requests for a store owned by the authenticated user", async () => {
    const { storesQuery } = mockSupabase()

    const response = await POST(requestBody({ store_id: "store-1", products: [{ name: "Tomato", sku: "TOM-1" }] }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      inserted: 1,
      matched: 1,
      needs_review: 0,
    })
    expect(storesQuery.eq).toHaveBeenCalledWith("id", "store-1")
    expect(storesQuery.eq).toHaveBeenCalledWith("owner_id", "user-1")
  })

  it("rate limits repeated POS product requests for the same user", async () => {
    mockSupabase({ user: { id: "pos-rate-user" }, store: { id: "store-1", owner_id: "pos-rate-user" } })

    let limited = false
    for (let index = 0; index < 20; index += 1) {
      const response = await POST(requestBody({ store_id: "store-1", products: [{ name: `Tomato ${index}` }] }))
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

  it("allows local dev preview requests without auth when the explicit bypass flag is enabled", async () => {
    process.env.NEXT_PUBLIC_DEV_PREVIEW = "1"
    supabaseMocks.getServerSupabase.mockReturnValue(null)

    const response = await POST(requestBody({ products: [{ name: "Tomato" }] }))

    expect(response.status).toBe(200)
    expect(supabaseMocks.getServerSupabase).not.toHaveBeenCalled()
  })

  it("rejects invalid or oversized product payloads", async () => {
    mockSupabase()

    const invalid = await POST(requestBody({ store_id: "store-1", products: [{ name: "" }] }))
    expect(invalid.status).toBe(400)
    await expect(invalid.json()).resolves.toEqual({ error: "Invalid products payload" })

    const tooMany = await POST(
      requestBody({
        store_id: "store-1",
        products: Array.from({ length: 101 }, (_, index) => ({ name: `Product ${index}` })),
      })
    )
    expect(tooMany.status).toBe(413)
    await expect(tooMany.json()).resolves.toEqual({ error: "Too many products" })
  })
})
