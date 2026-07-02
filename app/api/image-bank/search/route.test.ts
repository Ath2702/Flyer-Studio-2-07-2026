import { beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/image-bank/search/route"
import { NO_STORE_HEADERS } from "@/lib/server/cache-control"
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
    expect(response.headers.get("Cache-Control")).toBe(NO_STORE_HEADERS["Cache-Control"])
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
      filter_source: null,
      sort_mode: "popular",
      page_limit: 60,
      page_offset: 48,
    })
  })

  it("does not forward Popular tab state as an image-bank source filter", async () => {
    const rpc = vi.fn(async () => ({
      data: [
        {
          id: "p1",
          display_name: "Dahi Cup",
          canonical_name: "Dahi Cup",
          brand: "Amul",
          category: "dairy",
          image_url: "/dahi.png",
          source: "system",
          total_count: 1,
        },
      ],
      error: null,
    }))
    vi.mocked(getServerSupabase).mockResolvedValue({ rpc } as never)

    const response = await GET(
      new Request("https://example.test/api/image-bank/search?q=dahi&source=popular&sort=popular&limit=48")
    )

    expect(response.status).toBe(200)
    expect(rpc).toHaveBeenCalledWith("search_product_images", expect.objectContaining({
      q: "dahi",
      filter_source: null,
      sort_mode: "popular",
    }))
  })

  it("derives a lightweight Supabase WebP thumbnail when a catalog row only has the original URL", async () => {
    const imageUrl = "https://demo.supabase.co/storage/v1/object/public/image-bank/system/dahi.png"
    const rpc = vi.fn(async () => ({
      data: [
        {
          id: "p1",
          display_name: "Dahi Cup",
          canonical_name: "Dahi Cup",
          image_url: imageUrl,
          thumb_url: null,
          total_count: 1,
        },
      ],
      error: null,
    }))
    vi.mocked(getServerSupabase).mockResolvedValue({ rpc } as never)

    const response = await GET(new Request("https://example.test/api/image-bank/search?q=dahi"))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      results: [
        {
          id: "p1",
          thumb_url:
            "https://demo.supabase.co/storage/v1/render/image/public/image-bank/system/dahi.png?width=320&height=320&resize=contain&quality=70&format=webp",
        },
      ],
    })
  })

  it("still forwards explicit upload source filters when requested", async () => {
    const rpc = vi.fn(async () => ({ data: [], error: null }))
    vi.mocked(getServerSupabase).mockResolvedValue({ rpc } as never)

    const response = await GET(new Request("https://example.test/api/image-bank/search?q=dahi&source=upload&limit=10"))

    expect(response.status).toBe(200)
    expect(rpc).toHaveBeenCalledWith("search_product_images", expect.objectContaining({
      q: "dahi",
      filter_source: "upload",
    }))
  })

  it("returns a useful error body and logs a safe diagnostic when the RPC fails", async () => {
    const rpcError = {
      message: "function search_product_images(text) does not exist",
      code: "42883",
      details: "No function matches the given name and argument types.",
    }
    const rpc = vi.fn(async () => ({ data: null, error: rpcError }))
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined)
    vi.mocked(getServerSupabase).mockResolvedValue({ rpc } as never)

    const response = await GET(new Request("https://example.test/api/image-bank/search?q=dahi&limit=48"))

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toMatchObject({
      error: "Image bank search failed",
      message: rpcError.message,
      code: "42883",
      details: rpcError.details,
    })
    expect(consoleError).toHaveBeenCalledWith(
      "[image-bank/search] RPC failed",
      expect.objectContaining({ code: "42883", message: rpcError.message })
    )
    consoleError.mockRestore()
  })
})
