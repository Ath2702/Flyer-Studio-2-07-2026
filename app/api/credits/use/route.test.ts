import { beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/credits/use/route"
import { consumeCredit } from "@/lib/credits"
import { getServerSupabase } from "@/lib/supabase/server"

vi.mock("@/lib/supabase/server", () => ({ getServerSupabase: vi.fn() }))
vi.mock("@/lib/credits", () => ({ consumeCredit: vi.fn() }))

describe("credits/use route", () => {
  beforeEach(() => {
    vi.mocked(getServerSupabase).mockReset()
    vi.mocked(consumeCredit).mockReset()
  })

  it("returns 401 and never consumes a credit when unauthenticated", async () => {
    vi.mocked(getServerSupabase).mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: null } }) },
    } as never)

    const res = await POST()
    expect(res.status).toBe(401)
    expect(consumeCredit).not.toHaveBeenCalled()
  })

  it("consumes a credit for the session user id (not any client-supplied id)", async () => {
    const client = { auth: { getUser: async () => ({ data: { user: { id: "session-user" } } }) } }
    vi.mocked(getServerSupabase).mockResolvedValue(client as never)
    vi.mocked(consumeCredit).mockResolvedValue({
      ok: true,
      state: {
        plan: "pro",
        creditsUsed: 1,
        creditsRemaining: 9,
        canExport: true,
        watermark: false,
        planExpiresAt: null,
      },
    })

    const res = await POST()
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({ success: true, watermark: false })
    // Derived from the authenticated session, with the real client instance.
    expect(consumeCredit).toHaveBeenCalledWith(client, "session-user")
  })
})
