import { beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/account/status/route"
import { resolveAccountAccess } from "@/lib/server/account-gate"
import { getServerSupabase } from "@/lib/supabase/server"

vi.mock("@/lib/supabase/server", () => ({ getServerSupabase: vi.fn() }))
vi.mock("@/lib/server/account-gate", () => ({ resolveAccountAccess: vi.fn() }))

describe("GET /api/account/status", () => {
  beforeEach(() => {
    vi.mocked(getServerSupabase).mockReset()
    vi.mocked(resolveAccountAccess).mockReset()
  })

  it("returns the server-resolved account access for the authenticated user", async () => {
    const supabase = {
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: "user-1", email: "owner@example.com" } } })) },
    }
    vi.mocked(getServerSupabase).mockResolvedValue(supabase as never)
    vi.mocked(resolveAccountAccess).mockResolvedValue({
      status: "trial",
      canUseEditor: true,
      canExport: true,
      canDownload: true,
      canPreview: true,
      trialCreditsRemaining: 2,
      trialDaysRemaining: 3,
      lockoutCountdownDays: 0,
    })

    const response = await GET()

    expect(response.status).toBe(200)
    expect(response.headers.get("Cache-Control")).toBe("private, max-age=30")
    await expect(response.json()).resolves.toMatchObject({ status: "trial", trialCreditsRemaining: 2 })
    expect(resolveAccountAccess).toHaveBeenCalledWith(supabase, "user-1", { accountEmail: "owner@example.com" })
  })
})
