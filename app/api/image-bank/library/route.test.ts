import { beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/image-bank/library/route"
import {
  IMAGE_LIBRARY_CACHE_TTL_SECONDS,
  imageLibraryCacheKey,
} from "@/lib/server/cache-keys"
import { cacheAsideJson } from "@/lib/server/redis-cache"
import { getServerSupabase } from "@/lib/supabase/server"

vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: vi.fn(),
}))

vi.mock("@/lib/server/redis-cache", () => ({
  cacheAsideJson: vi.fn(async (_key: string, _ttl: number, loader: () => Promise<unknown>) => loader()),
}))

describe("image-bank library route", () => {
  beforeEach(() => {
    vi.mocked(getServerSupabase).mockReset()
    vi.mocked(cacheAsideJson).mockClear()
  })

  it("returns thumb_url for display-only library thumbnails while staying no-store", async () => {
    const stores = {
      eq: vi.fn(() => stores),
      maybeSingle: vi.fn(async () => ({ data: { id: "store-1" } })),
    }
    const baskets = {
      eq: vi.fn(async () => ({ data: [{ id: "basket-1" }] })),
    }
    const basketItems = {
      in: vi.fn(() => basketItems),
      not: vi.fn(async () => ({ data: [{ image_bank_id: "image-1" }], error: null })),
    }
    const imageBank = {
      in: vi.fn(async () => ({
      data: [
        {
          id: "image-1",
          canonical_name: "amul-milk",
          display_name: "Amul Milk",
          brand: "Amul",
          category: "dairy",
          image_url: "/full.png",
          thumb_url: "/thumb.webp",
          variants: null,
        },
      ],
      error: null,
    })),
    }

    const selects: Record<string, ReturnType<typeof vi.fn>> = {}
    const from = vi.fn((table: string) => {
      if (table === "stores") {
        selects.stores = vi.fn(() => stores)
        return { select: selects.stores }
      }
      if (table === "baskets") {
        selects.baskets = vi.fn(() => baskets)
        return { select: selects.baskets }
      }
      if (table === "basket_items") {
        selects.basket_items = vi.fn(() => basketItems)
        return { select: selects.basket_items }
      }
      if (table === "image_bank") {
        selects.image_bank = vi.fn(() => imageBank)
        return { select: selects.image_bank }
      }
      throw new Error(`Unexpected table: ${table}`)
    })

    vi.mocked(getServerSupabase).mockResolvedValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: "user-1" } } })) },
      from,
    } as never)

    const response = await GET(new Request("https://example.test/api/image-bank/library"))

    expect(response.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate, proxy-revalidate")
    expect(cacheAsideJson).toHaveBeenCalledWith(
      imageLibraryCacheKey("user-1"),
      IMAGE_LIBRARY_CACHE_TTL_SECONDS,
      expect.any(Function)
    )
    expect(selects.image_bank).toHaveBeenCalledWith(expect.stringContaining("thumb_url"))
    await expect(response.json()).resolves.toMatchObject({
      results: [{ id: "image-1", image_url: "/full.png", thumb_url: "/thumb.webp" }],
      count: 1,
    })
  })

  it("returns cached library payload without re-running basket/image fanout queries", async () => {
    vi.mocked(cacheAsideJson).mockResolvedValueOnce({
      results: [{ id: "image-1", display_name: "Cached Milk", image_url: "/cached.png", thumb_url: "/cached.webp" }],
      count: 1,
    })
    const from = vi.fn()
    vi.mocked(getServerSupabase).mockResolvedValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: "user-1" } } })) },
      from,
    } as never)

    const response = await GET(new Request("https://example.test/api/image-bank/library"))

    expect(response.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate, proxy-revalidate")
    expect(from).not.toHaveBeenCalled()
    await expect(response.json()).resolves.toMatchObject({
      results: [{ id: "image-1", thumb_url: "/cached.webp" }],
      count: 1,
    })
  })

  it("derives missing thumbnails for cached Supabase image-bank rows", async () => {
    vi.mocked(cacheAsideJson).mockResolvedValueOnce({
      results: [
        {
          id: "image-1",
          display_name: "Cached Milk",
          image_url: "https://demo.supabase.co/storage/v1/object/public/image-bank/system/milk.png",
          thumb_url: null,
        },
      ],
      count: 1,
    })
    const from = vi.fn()
    vi.mocked(getServerSupabase).mockResolvedValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: "user-1" } } })) },
      from,
    } as never)

    const response = await GET(new Request("https://example.test/api/image-bank/library"))

    expect(response.status).toBe(200)
    expect(from).not.toHaveBeenCalled()
    await expect(response.json()).resolves.toMatchObject({
      results: [
        {
          id: "image-1",
          thumb_url:
            "https://demo.supabase.co/storage/v1/render/image/public/image-bank/system/milk.png?width=320&height=320&resize=contain&quality=70&format=webp",
        },
      ],
      count: 1,
    })
  })
})
