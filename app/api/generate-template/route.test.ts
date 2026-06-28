import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/generate-template/route"
import { consumeCredit } from "@/lib/credits"
import { resolveAccountAccess } from "@/lib/server/account-gate"

const supabaseMocks = vi.hoisted(() => ({
  getServerSupabase: vi.fn(),
}))

vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: supabaseMocks.getServerSupabase,
}))

vi.mock("@/lib/credits", () => ({
  consumeCredit: vi.fn(),
}))
vi.mock("@/lib/server/account-gate", () => ({ resolveAccountAccess: vi.fn() }))

describe("generate-template route", () => {
  const originalKey = process.env.GEMINI_API_KEY
  const originalDevPreview = process.env.NEXT_PUBLIC_DEV_PREVIEW

  beforeEach(() => {
    vi.restoreAllMocks()
    supabaseMocks.getServerSupabase.mockReset()
    vi.mocked(consumeCredit).mockReset()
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
    vi.mocked(consumeCredit).mockResolvedValue({
      ok: true,
      state: {
        plan: "pro",
        creditsUsed: 1,
        creditsRemaining: 4,
        canExport: true,
        watermark: false,
        planExpiresAt: null,
      },
    })
    delete process.env.GEMINI_API_KEY
    delete process.env.NEXT_PUBLIC_DEV_PREVIEW
  })

  afterEach(() => {
    process.env.GEMINI_API_KEY = originalKey
    process.env.NEXT_PUBLIC_DEV_PREVIEW = originalDevPreview
    vi.unstubAllGlobals()
  })

  function requestBody(body: unknown) {
    return new Request("http://test.local/api/generate-template", {
      method: "POST",
      body: JSON.stringify(body),
    })
  }

  function mockSupabase({
    user = { id: "user-1" },
    store = { id: "store-1", owner_id: "user-1" },
  }: {
    user?: { id: string; email?: string } | null
    store?: { id: string; owner_id?: string } | null
  } = {}) {
    const storesQuery = {
      select: vi.fn(() => storesQuery),
      eq: vi.fn(() => storesQuery),
      maybeSingle: vi.fn(async () => ({ data: store, error: null })),
    }
    supabaseMocks.getServerSupabase.mockReturnValue({
      auth: { getUser: vi.fn(async () => ({ data: { user } })) },
      from: vi.fn((table: string) => {
        if (table !== "stores") throw new Error(`Unexpected table ${table}`)
        return storesQuery
      }),
    })
    return { storesQuery }
  }

  function mockGemini() {
    process.env.GEMINI_API_KEY = "test-key"
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      name: "Diwali Mega Sale",
                      slug: "diwali-mega-sale",
                      description: "Festival groceries with warm lights.",
                      title: "DIWALI MEGA SALE",
                      subtitle: "Festive offers on every aisle",
                      category: "festival",
                      tags: ["diwali", "festival"],
                      primary_color: "#9C1C1C",
                      accent_color: "#F2A40D",
                      hero_image_prompt: "Diwali supermarket banner with diyas and sweets.",
                      badges: ["hot", "new"],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }))
    )
  }

  it("rejects unauthenticated requests by default", async () => {
    mockSupabase({ user: null })

    const response = await POST(requestBody({ theme: "Diwali Sale", storeId: "store-1" }) as never)

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "Not authenticated" })
    expect(consumeCredit).not.toHaveBeenCalled()
  })

  it("rejects requests for a store not owned by the authenticated user", async () => {
    mockSupabase({ user: { id: "user-1" }, store: { id: "store-2", owner_id: "user-2" } })

    const response = await POST(requestBody({ theme: "Diwali Sale", storeId: "store-2" }) as never)

    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toEqual({ error: "Forbidden" })
    expect(consumeCredit).not.toHaveBeenCalled()
  })

  it("rejects users without available AI credits before calling Gemini", async () => {
    mockSupabase()
    process.env.GEMINI_API_KEY = "test-key"
    vi.mocked(consumeCredit).mockResolvedValue({
      ok: false,
      reason: "no_credits",
      state: {
        plan: "starter",
        creditsUsed: 5,
        creditsRemaining: 0,
        canExport: false,
        watermark: true,
        planExpiresAt: null,
      },
    })
    const fetchSpy = vi.fn()
    vi.stubGlobal("fetch", fetchSpy)

    const response = await POST(requestBody({ theme: "Diwali Sale", storeId: "store-1" }) as never)

    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toMatchObject({ error: "AI generation quota exceeded" })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("rejects empty themes", async () => {
    mockSupabase()
    const response = await POST(requestBody({ theme: "", storeId: "store-1" }) as never)

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ error: "Theme required" })
  })

  it("returns a friendly setup error when Gemini is not configured", async () => {
    mockSupabase()
    const response = await POST(requestBody({ theme: "Diwali Sale", storeId: "store-1" }) as never)

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toMatchObject({
      error: "GEMINI_API_KEY not configured",
      setupPath: "/store",
    })
  })

  it("turns a Gemini JSON blueprint into a local template payload", async () => {
    mockSupabase()
    mockGemini()

    const response = await POST(
      requestBody({ theme: "Diwali Sale", productSlots: 8, storeId: "store-1" }) as never
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      slug: "diwali-mega-sale",
      product_slots: 8,
      hero_image_url: expect.stringContaining("https://image.pollinations.ai/prompt/"),
    })
    expect(consumeCredit).toHaveBeenCalledWith(expect.anything(), "user-1")
  })

  it("does not consume monthly credits for the demo account", async () => {
    mockSupabase({ user: { id: "demo-user", email: "demo@shelfsnap.app" }, store: { id: "store-1", owner_id: "demo-user" } })
    mockGemini()

    const response = await POST(
      requestBody({ theme: "Client Demo Sale", productSlots: 6, storeId: "store-1" }) as never
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      slug: "diwali-mega-sale",
      product_slots: 6,
    })
    expect(consumeCredit).not.toHaveBeenCalled()
  })

  it("rate limits repeated requests for the same authenticated user", async () => {
    mockSupabase()
    mockGemini()

    let limited = false
    for (let index = 0; index < 8; index += 1) {
      const response = await POST(requestBody({ theme: `Diwali Sale ${index}`, storeId: "store-1" }) as never)
      if (response.status === 429) {
        limited = true
        await expect(response.json()).resolves.toEqual({
          error: "Rate limit exceeded. Please slow down and try again.",
        })
        break
      }
    }

    expect(limited).toBe(true)
  })

  it("allows local dev preview requests without auth when the explicit bypass flag is enabled", async () => {
    process.env.NEXT_PUBLIC_DEV_PREVIEW = "1"
    mockGemini()
    supabaseMocks.getServerSupabase.mockReturnValue(null)

    const response = await POST(requestBody({ theme: "Diwali Sale", productSlots: 6 }) as never)

    expect(response.status).toBe(200)
    expect(supabaseMocks.getServerSupabase).not.toHaveBeenCalled()
    expect(consumeCredit).not.toHaveBeenCalled()
  })

  it("rejects oversized request bodies", async () => {
    mockSupabase()

    const response = await POST(
      new Request("http://test.local/api/generate-template", {
        method: "POST",
        body: JSON.stringify({ theme: "x".repeat(12_000), storeId: "store-1" }),
      }) as never
    )

    expect(response.status).toBe(413)
    await expect(response.json()).resolves.toEqual({ error: "Request body too large" })
  })
})
