import { beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/image-bank/facets/route"
import { NO_STORE_HEADERS } from "@/lib/server/cache-control"
import { getServerSupabase } from "@/lib/supabase/server"

vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: vi.fn(),
}))

function req() {
  return new Request("https://example.test/api/image-bank/facets", {
    headers: { "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 250) + 1}` },
  })
}

describe("image-bank facets route", () => {
  beforeEach(() => {
    vi.mocked(getServerSupabase).mockReset()
  })

  it("returns sorted categories/brands and total from the SQL aggregate RPC", async () => {
    const rpc = vi.fn(async () => ({
      data: [
        {
          categories: [
            { value: "snacks", count: 12 },
            { value: "dairy", count: 5 },
          ],
          brands: [
            { value: "Amul", count: 8 },
            { value: "Tata", count: 3 },
          ],
          total: 17,
        },
      ],
      error: null,
    }))
    vi.mocked(getServerSupabase).mockResolvedValue({ rpc } as never)

    const response = await GET(req())

    expect(response.status).toBe(200)
    expect(response.headers.get("Cache-Control")).toBe(NO_STORE_HEADERS["Cache-Control"])
    await expect(response.json()).resolves.toEqual({
      categories: ["dairy", "snacks"],
      brands: ["Amul", "Tata"],
      total: 17,
    })
    expect(rpc).toHaveBeenCalledWith("image_bank_facets")
  })

  it("falls back to a bounded route-side aggregate when the RPC is missing", async () => {
    const limit = vi.fn(async () => ({
      data: [
        { category: "snacks", brand: "Amul" },
        { category: "snacks", brand: "Tata" },
        { category: "dairy", brand: null },
      ],
      count: 3,
      error: null,
    }))
    const eq = vi.fn(() => ({ limit }))
    const select = vi.fn(() => ({ eq, limit }))
    const from = vi.fn(() => ({ select }))
    const rpc = vi.fn(async () => ({ data: null, error: { message: "function image_bank_facets() does not exist", code: "42883" } }))
    vi.mocked(getServerSupabase).mockResolvedValue({ rpc, from } as never)

    const response = await GET(req())

    expect(response.status).toBe(200)
    expect(response.headers.get("Cache-Control")).toBe(NO_STORE_HEADERS["Cache-Control"])
    await expect(response.json()).resolves.toEqual({
      categories: ["dairy", "snacks"],
      brands: ["Amul", "Tata"],
      total: 3,
    })
  })
})
