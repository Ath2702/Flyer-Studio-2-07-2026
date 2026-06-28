import { beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/image-bank/library/route"
import { resolveAccountAccess } from "@/lib/server/account-gate"
import { getServerSupabase } from "@/lib/supabase/server"

vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: vi.fn(),
}))
vi.mock("@/lib/server/account-gate", () => ({ resolveAccountAccess: vi.fn() }))

describe("image-bank library route", () => {
  beforeEach(() => {
    vi.mocked(getServerSupabase).mockReset()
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
    expect(selects.image_bank).toHaveBeenCalledWith(expect.stringContaining("thumb_url"))
    await expect(response.json()).resolves.toMatchObject({
      results: [{ id: "image-1", image_url: "/full.png", thumb_url: "/thumb.webp" }],
      count: 1,
    })
  })
})
