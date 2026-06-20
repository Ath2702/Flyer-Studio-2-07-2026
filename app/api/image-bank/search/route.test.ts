import { beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/image-bank/search/route"
import { getServerSupabase } from "@/lib/supabase/server"

vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: vi.fn(),
}))

describe("image-bank search route", () => {
  beforeEach(() => {
    vi.mocked(getServerSupabase).mockReset()
  })

  it("delegates catalog search to the Postgres RPC with capped page size", async () => {
    const rpc = vi.fn(async () => ({
      data: [
        {
          id: "p1",
          display_name: "Amul Milk",
          canonical_name: "Amul Milk",
          brand: "Amul",
          category: "dairy",
          image_url: "/amul.png",
          thumb_url: "/amul-thumb.webp",
          source: "system",
          needs_details: false,
          popularity_score: 20,
          total_count: 1,
        },
      ],
      error: null,
    }))
    vi.mocked(getServerSupabase).mockResolvedValue({ rpc } as never)

    const response = await GET(
      new Request("https://example.test/api/image-bank/search?q=amul&category=dairy&source=system&sort=popular&limit=999&offset=48")
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      results: [{ id: "p1", display_name: "Amul Milk", thumb_url: "/amul-thumb.webp" }],
      count: 1,
      offset: 48,
      limit: 60,
    })
    expect(rpc).toHaveBeenCalledWith("search_product_images", {
      q: "amul",
      filter_category: "dairy",
      filter_brand: null,
      filter_source: "system",
      sort_mode: "popular",
      page_limit: 60,
      page_offset: 48,
    })
  })
})
