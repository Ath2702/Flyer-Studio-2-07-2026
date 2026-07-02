import { beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/onboarding/complete/route"
import { getServerSupabase } from "@/lib/supabase/server"

vi.mock("@/lib/supabase/server", () => ({ getServerSupabase: vi.fn() }))

describe("POST /api/onboarding/complete", () => {
  beforeEach(() => {
    vi.mocked(getServerSupabase).mockReset()
  })

  it("rejects completion until Terms and Privacy Policy are both accepted", async () => {
    vi.mocked(getServerSupabase).mockResolvedValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: "user-1" } } })) },
    } as never)

    const response = await POST(new Request("http://localhost/api/onboarding/complete", {
      method: "POST",
      body: JSON.stringify({
        storeName: "Fresh City Mart",
        mobile: "9876543210",
        countryCode: "IN",
        state: "Maharashtra",
        acceptedTerms: true,
        acceptedPrivacy: false,
      }),
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: "Please complete the required setup fields.",
      fields: { acceptedPrivacy: "Accept the Privacy Policy to continue." },
    })
  })

  it("updates the owner store row and stamps legal acceptance", async () => {
    const updatePayloads: unknown[] = []
    const eqUpdate = vi.fn(async () => ({ error: null }))
    const update = vi.fn((payload: unknown) => {
      updatePayloads.push(payload)
      return { eq: eqUpdate }
    })
    const maybeSingle = vi.fn().mockResolvedValue({ data: { id: "store-1" }, error: null })
    const eqSelect = vi.fn(() => ({ maybeSingle }))
    const select = vi.fn(() => ({ eq: eqSelect }))
    const from = vi.fn(() => ({ select, update }))

    vi.mocked(getServerSupabase).mockResolvedValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: "user-1" } } })) },
      from,
    } as never)

    const response = await POST(new Request("http://localhost/api/onboarding/complete", {
      method: "POST",
      body: JSON.stringify({
        storeName: "Fresh City Mart",
        mobile: "9876543210",
        countryCode: "IN",
        state: "Maharashtra",
        storeCategory: "Supermarket",
        acceptedTerms: true,
        acceptedPrivacy: true,
      }),
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ success: true })
    expect(from).toHaveBeenCalledWith("stores")
    expect(updatePayloads[0]).toMatchObject({
      name: "Fresh City Mart",
      whatsapp_number: "+91 9876543210",
      country_code: "IN",
      state: "Maharashtra",
      store_category: "Supermarket",
      terms_version: "2026-01",
      privacy_version: "2026-01",
    })
    expect(updatePayloads[0]).toMatchObject({
      terms_accepted_at: expect.any(String),
      privacy_accepted_at: expect.any(String),
      onboarding_completed_at: expect.any(String),
    })
    expect(eqUpdate).toHaveBeenCalledWith("owner_id", "user-1")
  })
})
