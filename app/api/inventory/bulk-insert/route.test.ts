import { beforeEach, describe, expect, it, vi } from "vitest"

import { matchImageBank } from "@/lib/matching"
import { POST } from "@/app/api/inventory/bulk-insert/route"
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

describe("inventory bulk-insert route", () => {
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
  })

  function requestBody(body: unknown) {
    return new Request("http://test.local/api/inventory/bulk-insert", {
      method: "POST",
      body: JSON.stringify(body),
    })
  }

  function authedClient(opts: { user: { id: string } | null; store?: unknown; upsert?: ReturnType<typeof vi.fn> }) {
    const upsert = opts.upsert ?? vi.fn(async () => ({ error: null }))
    const storesQuery = {
      select: vi.fn(() => storesQuery),
      eq: vi.fn(() => storesQuery),
      maybeSingle: vi.fn(async () => ({ data: opts.store ?? null, error: null })),
    }
    const from = vi.fn((table: string) => (table === "stores" ? storesQuery : { upsert }))
    return {
      client: {
        auth: { getUser: vi.fn(async () => ({ data: { user: opts.user } })) },
        from,
      },
      upsert,
      storesQuery,
      from,
    }
  }

  it("rejects unauthenticated match-only requests (no store_id)", async () => {
    const { client, upsert } = authedClient({ user: null })
    supabaseMocks.getServerSupabase.mockReturnValue(client)

    const response = await POST(requestBody({ products: [{ name: "Tomato", sku: "TOM-1" }] }))

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "Not authenticated" })
    expect(upsert).not.toHaveBeenCalled()
  })

  it("returns image matches for an authenticated user without writing when store_id is omitted", async () => {
    const { client, upsert, from } = authedClient({ user: { id: "user-1" } })
    supabaseMocks.getServerSupabase.mockReturnValue(client)

    const response = await POST(requestBody({ products: [{ name: "Tomato", sku: "TOM-1" }] }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      inserted: 1,
      image_matched: 1,
      needing_review: 0,
    })
    expect(from).not.toHaveBeenCalledWith("products")
    expect(upsert).not.toHaveBeenCalled()
  })

  it("rejects store writes when the request is not authenticated", async () => {
    const { client, upsert } = authedClient({ user: null })
    supabaseMocks.getServerSupabase.mockReturnValue(client)

    const response = await POST(requestBody({ store_id: "store-1", products: [{ name: "Tomato" }] }))

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "Not authenticated" })
    expect(upsert).not.toHaveBeenCalled()
  })

  it("upserts products only after confirming the store belongs to the current user", async () => {
    const { client, upsert, storesQuery, from } = authedClient({ user: { id: "user-1" }, store: { id: "store-1" } })
    supabaseMocks.getServerSupabase.mockReturnValue(client)

    const response = await POST(
      requestBody({
        store_id: "store-1",
        products: [
          {
            name: "Tomato",
            sku: "TOM-1",
            sale_price: 20,
            regular_price: 30,
            unit: "kg",
            category: "vegetables",
          },
        ],
      })
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      inserted: 1,
      image_matched: 1,
      needing_review: 0,
    })
    expect(storesQuery.eq).toHaveBeenCalledWith("id", "store-1")
    expect(storesQuery.eq).toHaveBeenCalledWith("owner_id", "user-1")
    expect(from).toHaveBeenCalledWith("products")
    expect(upsert).toHaveBeenCalledWith(
      [
        {
          store_id: "store-1",
          name: "Tomato",
          sku: "TOM-1",
          sale_price: 20,
          regular_price: 30,
          unit: "kg",
          category: "vegetables",
          image_url: "/tomato.png",
          image_source: "bank",
        },
      ],
      { onConflict: "store_id,sku" }
    )
  })

  it("does not upsert when store_id is not owned by the current user", async () => {
    const { client, upsert } = authedClient({ user: { id: "user-1" }, store: null })
    supabaseMocks.getServerSupabase.mockReturnValue(client)

    const response = await POST(requestBody({ store_id: "store-2", products: [{ name: "Tomato" }] }))

    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toEqual({ error: "Forbidden" })
    expect(upsert).not.toHaveBeenCalled()
  })
})
