import { beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/trial/use-credit/route"
import { consumeTrialCredit } from "@/lib/credits"
import { getServerSupabase } from "@/lib/supabase/server"

vi.mock("@/lib/supabase/server", () => ({ getServerSupabase: vi.fn() }))
vi.mock("@/lib/credits", () => ({ consumeTrialCredit: vi.fn() }))

describe("POST /api/trial/use-credit", () => {
  beforeEach(() => {
    vi.mocked(getServerSupabase).mockReset()
    vi.mocked(consumeTrialCredit).mockReset()
  })

  it("consumes a trial credit for a first-time template open", async () => {
    const supabase = {
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: "user-1" } } })) },
    }
    vi.mocked(getServerSupabase).mockResolvedValue(supabase as never)
    vi.mocked(consumeTrialCredit).mockResolvedValue({
      ok: true,
      alreadyUsed: false,
      state: {
        trialCreditsTotal: 3,
        trialCreditsUsed: 1,
        trialCreditsRemaining: 2,
        trialTemplatesUsed: ["template-1"],
        trialExpiresAt: "2026-07-01T00:00:00.000Z",
      },
    })

    const response = await POST(new Request("http://localhost/api/trial/use-credit", {
      method: "POST",
      body: JSON.stringify({ templateId: "template-1" }),
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ success: true, alreadyUsed: false, trialCreditsRemaining: 2 })
    expect(consumeTrialCredit).toHaveBeenCalledWith(supabase, "user-1", "template-1")
  })

  it("returns success without charging again when the template was already opened", async () => {
    vi.mocked(getServerSupabase).mockResolvedValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: "user-1" } } })) },
    } as never)
    vi.mocked(consumeTrialCredit).mockResolvedValue({
      ok: true,
      alreadyUsed: true,
      state: {
        trialCreditsTotal: 3,
        trialCreditsUsed: 1,
        trialCreditsRemaining: 2,
        trialTemplatesUsed: ["template-1"],
        trialExpiresAt: "2026-07-01T00:00:00.000Z",
      },
    })

    const response = await POST(new Request("http://localhost/api/trial/use-credit", {
      method: "POST",
      body: JSON.stringify({ templateId: "template-1" }),
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ success: true, alreadyUsed: true, trialCreditsRemaining: 2 })
  })
})
