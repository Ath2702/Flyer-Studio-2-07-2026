import { beforeEach, describe, expect, it, vi } from "vitest"

import { GET, PUT } from "@/app/api/baskets/[id]/route"
import { resolveAccountAccess } from "@/lib/server/account-gate"
import { getServerSupabase } from "@/lib/supabase/server"

vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: vi.fn(),
}))
vi.mock("@/lib/server/account-gate", () => ({ resolveAccountAccess: vi.fn() }))

// Minimal supabase mock: auth.getUser + from("baskets").select().eq().maybeSingle()
function mockSupabase(opts: { userId: string | null; basketOwnerId: string | null }) {
  const basket =
    opts.basketOwnerId === null
      ? null
      : {
          id: "basket-1",
          store_id: "store-1",
          name: "Weekend",
          created_at: "2026-06-22T00:00:00Z",
          preview_image_url: null,
          stores: { owner_id: opts.basketOwnerId },
        }

  const maybeSingle = vi.fn(async () => ({ data: basket }))
  const eq = vi.fn(() => ({ maybeSingle }))
  const select = vi.fn(() => ({ eq }))
  const from = vi.fn(() => ({ select }))

  return {
    auth: { getUser: vi.fn(async () => ({ data: { user: opts.userId ? { id: opts.userId } : null } })) },
    from,
  }
}

function params(id = "basket-1") {
  return { params: Promise.resolve({ id }) }
}

describe("baskets/[id] ownership + guards", () => {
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

  it("GET returns 403 when the basket belongs to another user", async () => {
    vi.mocked(getServerSupabase).mockResolvedValue(
      mockSupabase({ userId: "user-1", basketOwnerId: "other-user" }) as never
    )

    const res = await GET(new Request("http://test.local/api/baskets/basket-1"), params())
    expect(res.status).toBe(403)
    await expect(res.json()).resolves.toEqual({ error: "Forbidden" })
  })

  it("GET returns 401 when unauthenticated", async () => {
    vi.mocked(getServerSupabase).mockResolvedValue(
      mockSupabase({ userId: null, basketOwnerId: "user-1" }) as never
    )

    const res = await GET(new Request("http://test.local/api/baskets/basket-1"), params())
    expect(res.status).toBe(401)
  })

  it("PUT rejects an oversized body with 413 before mutating", async () => {
    vi.mocked(getServerSupabase).mockResolvedValue(
      mockSupabase({ userId: "user-1", basketOwnerId: "user-1" }) as never
    )

    const huge = JSON.stringify({ name: "x".repeat(300_000) })
    const res = await PUT(
      new Request("http://test.local/api/baskets/basket-1", { method: "PUT", body: huge }),
      params()
    )
    expect(res.status).toBe(413)
    await expect(res.json()).resolves.toEqual({ error: "Request body too large" })
  })
})
