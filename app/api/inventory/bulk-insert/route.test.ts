import { beforeEach, describe, expect, it, vi } from "vitest"

import { createClient } from "@supabase/supabase-js"
import { matchImageBank } from "@/lib/matching"
import { POST } from "@/app/api/inventory/bulk-insert/route"

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(),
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
    vi.mocked(matchImageBank).mockReturnValue([{ name: "Tomato", sku: "TOM-1", image_url: "/tomato.png", score: 1 }])
  })

  it("upserts products to Supabase when store_id is provided", async () => {
    const upsert = vi.fn(async () => ({ error: null }))
    const from = vi.fn(() => ({ upsert }))
    vi.mocked(createClient).mockReturnValue({ from } as never)

    const response = await POST(
      new Request("http://test.local/api/inventory/bulk-insert", {
        method: "POST",
        body: JSON.stringify({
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
        }),
      })
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      inserted: 1,
      image_matched: 1,
      needing_review: 0,
    })
    expect(createClient).toHaveBeenCalled()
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
})
