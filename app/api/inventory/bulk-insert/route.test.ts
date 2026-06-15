import { beforeEach, describe, expect, it, vi } from "vitest"

import { matchImageBank } from "@/lib/matching"
import { POST } from "@/app/api/inventory/bulk-insert/route"

const supabaseMocks = vi.hoisted(() => ({
  getServerSupabase: vi.fn(),
}))

vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: supabaseMocks.getServerSupabase,
}))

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
    vi.mocked(matchImageBank).mockReturnValue([{ name: "Tomato", sku: "TOM-1", image_url: "/tomato.png", score: 1 }])
  })

  function requestBody(body: unknown) {
    return new Request("http://test.local/api/inventory/bulk-insert", {
      method: "POST",
      body: JSON.stringify(body),
    })
  }

  it("returns image matches without touching Supabase when store_id is omitted", async () => {
    const response = await POST(requestBody({ products: [{ name: "Tomato", sku: "TOM-1" }] }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      inserted: 1,
      image_matched: 1,
      needing_review: 0,
    })
    expect(supabaseMocks.getServerSupabase).not.toHaveBeenCalled()
  })

  it("rejects store writes when the request is not authenticated", async () => {
    const upsert = vi.fn(async () => ({ error: null }))
    const from = vi.fn(() => ({ upsert }))
    supabaseMocks.getServerSupabase.mockReturnValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: null } })) },
      from,
    })

    const response = await POST(requestBody({ store_id: "store-1", products: [{ name: "Tomato" }] }))

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "Not authenticated" })
    expect(upsert).not.toHaveBeenCalled()
  })

  it("upserts products only after confirming the store belongs to the current user", async () => {
    const upsert = vi.fn(async () => ({ error: null }))
    const storesQuery = {
      select: vi.fn(() => storesQuery),
      eq: vi.fn(() => storesQuery),
      maybeSingle: vi.fn(async () => ({ data: { id: "store-1" }, error: null })),
    }
    const from = vi.fn((table: string) => (table === "stores" ? storesQuery : { upsert }))
    supabaseMocks.getServerSupabase.mockReturnValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: "user-1" } } })) },
      from,
    })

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
    const upsert = vi.fn(async () => ({ error: null }))
    const storesQuery = {
      select: vi.fn(() => storesQuery),
      eq: vi.fn(() => storesQuery),
      maybeSingle: vi.fn(async () => ({ data: null, error: null })),
    }
    const from = vi.fn((table: string) => (table === "stores" ? storesQuery : { upsert }))
    supabaseMocks.getServerSupabase.mockReturnValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: "user-1" } } })) },
      from,
    })

    const response = await POST(requestBody({ store_id: "store-2", products: [{ name: "Tomato" }] }))

    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toEqual({ error: "Forbidden" })
    expect(upsert).not.toHaveBeenCalled()
  })
})
