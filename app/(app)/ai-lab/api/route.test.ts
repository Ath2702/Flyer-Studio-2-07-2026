import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/(app)/ai-lab/api/route"
import { getServerSupabase } from "@/lib/supabase/server"
import { resolveAILabEntitlement } from "@/lib/ai-lab/server-entitlement"
import { countThisMonthsImages, countTodaysGenerations, recordGeneration, recordImage } from "@/lib/ai-lab/server-usage"
import { generateFlyerCopy, generateHeroImage } from "@/lib/ai-lab/ai-provider"
import type { CopyResult } from "@/lib/ai-lab/copy-validation"

vi.mock("@/lib/supabase/server", () => ({ getServerSupabase: vi.fn() }))
vi.mock("@/lib/ai-lab/server-entitlement", () => ({ resolveAILabEntitlement: vi.fn() }))
vi.mock("@/lib/ai-lab/server-usage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ai-lab/server-usage")>()
  return {
    ...actual,
    countTodaysGenerations: vi.fn(async () => 0),
    recordGeneration: vi.fn(async () => {}),
    countThisMonthsImages: vi.fn(async () => 0),
    recordImage: vi.fn(async () => {}),
  }
})
vi.mock("@/lib/ai-lab/ai-provider", () => ({
  AI_IMAGE_GENERATION_ERROR: "AI image could not be generated. Try again or uncheck premium image.",
  generateFlyerCopy: vi.fn(),
  generateHeroImage: vi.fn(),
  resolveCopyProvider: vi.fn(() => "openai"),
}))

const AI_IMAGE_GENERATION_ERROR = "AI image could not be generated. Try again or uncheck premium image."
const AI_IMAGE_PROMPT_REQUIRED = "Please describe your flyer so the AI knows what background to create."

const validCopy: CopyResult = {
  offer_headline: "WEEKEND SAVINGS",
  offer_subheadline: "Fresh deals",
  offer_date_text: "Valid 13-15 Jun 2026",
  primary_color: "#E53935",
  accent_color: "#FFD600",
  card_background_color: "#FFF7ED",
  product_area_background: "#FDE68A",
  footer_background_color: "#7F1D1D",
  footer_text_color: "#FFFFFF",
  price_badge_color: "#DC2626",
  offer_badge_color: "#16A34A",
  palette: {
    primary_color: "#E53935",
    accent_color: "#FFD600",
    grid_bg: "#FDE68A",
    card_bg: "#FFF7ED",
    grid_border_color: "#F97316",
    price_badge_color: "#DC2626",
    discount_badge_bg: "#16A34A",
    footer_bg: "#7F1D1D",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FFD600",
  },
  recommended_layout: "uniform-grid",
}

const items = [{ product_name: "Atta 5kg", price: 250, mrp: 300, unit: "5kg" }]

function postRequest(body: unknown) {
  return new Request("http://localhost/ai-lab/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

function chain(data: unknown) {
  const obj: Record<string, unknown> = {}
  obj.select = () => obj
  obj.eq = () => obj
  obj.order = () => obj
  obj.gte = () => obj
  obj.maybeSingle = async () => ({ data, error: null })
  obj.insert = async () => ({ error: null })
  return obj
}

function fakeSupabase(user: { id: string } | null) {
  return {
    auth: { getUser: async () => ({ data: { user } }) },
    from: () => chain({ name: "Test Store", currency: "INR", default_language: "en" }),
  }
}

describe("/ai-lab/api POST", () => {
  beforeEach(() => {
    vi.mocked(generateFlyerCopy).mockResolvedValue(validCopy)
    vi.mocked(generateHeroImage).mockResolvedValue("http://example.com/hero.png")
    vi.mocked(countTodaysGenerations).mockResolvedValue(0)
    vi.mocked(countThisMonthsImages).mockResolvedValue(0)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.clearAllMocks()
  })

  it("returns 503 when AI Lab is disabled (hidden from the public)", async () => {
    vi.stubEnv("NEXT_PUBLIC_AI_LAB_ENABLED", "")
    vi.stubEnv("NEXT_PUBLIC_DEV_PREVIEW", "")
    const res = await POST(postRequest({ basketId: "ai-lab-local-basket-draft", items }))
    expect(res.status).toBe(503)
    expect((await res.json()).code).toBe("feature_disabled")
  })

  it("rejects unauthenticated requests with 401", async () => {
    vi.mocked(getServerSupabase).mockReturnValue(fakeSupabase(null) as never)
    const res = await POST(postRequest({ basketId: "ai-lab-local-basket-draft", items }))
    expect(res.status).toBe(401)
  })

  it("rejects non-Pro users with 403", async () => {
    vi.mocked(getServerSupabase).mockReturnValue(fakeSupabase({ id: "u1" }) as never)
    vi.mocked(resolveAILabEntitlement).mockResolvedValue({
      storeId: "s1",
      plan: "starter",
      isPro: false,
      aiPass: false,
      tier: "standard",
    })
    const res = await POST(postRequest({ basketId: "ai-lab-local-basket-draft", items }))
    expect(res.status).toBe(403)
  })

  it("returns 429 when the daily limit is reached", async () => {
    vi.mocked(getServerSupabase).mockReturnValue(fakeSupabase({ id: "u1" }) as never)
    vi.mocked(resolveAILabEntitlement).mockResolvedValue({
      storeId: "s1",
      plan: "pro",
      isPro: true,
      aiPass: false,
      tier: "standard",
    })
    vi.mocked(countTodaysGenerations).mockResolvedValue(5)
    const res = await POST(postRequest({ basketId: "ai-lab-local-basket-draft", items }))
    expect(res.status).toBe(429)
  })

  it("requires a prompt when the premium AI image option is checked", async () => {
    vi.stubEnv("NEXT_PUBLIC_DEV_PREVIEW", "1")

    const res = await POST(postRequest({ basketId: "ai-lab-local-basket-draft", items, generateImage: true, promptHint: "   " }))

    expect(res.status).toBe(400)
    await expect(res.json()).resolves.toMatchObject({ error: AI_IMAGE_PROMPT_REQUIRED, code: "image_prompt_required" })
    expect(generateFlyerCopy).not.toHaveBeenCalled()
    expect(generateHeroImage).not.toHaveBeenCalled()
  })

  it("generates a flyer for an entitled Pro user and records usage", async () => {
    vi.mocked(getServerSupabase).mockReturnValue(fakeSupabase({ id: "u1" }) as never)
    vi.mocked(resolveAILabEntitlement).mockResolvedValue({
      storeId: "s1",
      plan: "pro",
      isPro: true,
      aiPass: false,
      tier: "standard",
    })
    const res = await POST(postRequest({ basketId: "ai-lab-local-basket-draft", items }))
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.copy).toMatchObject(validCopy)
    expect(json.heroImageUrl).toBe("http://example.com/hero.png")
    expect(json.heroImagePrompt).toContain("Create exactly one standalone 16:9 landscape supermarket flyer hero image.")
    expect(json.palette).toMatchObject(validCopy.palette!)
    expect(json.tier).toBe("standard")
    expect(recordGeneration).toHaveBeenCalledOnce()
    expect(generateFlyerCopy).toHaveBeenCalledWith(expect.any(String), { tier: "standard" })
  })

  it("generates a Nano Banana hero and records the image for an AI Pass user under the cap", async () => {
    vi.mocked(getServerSupabase).mockReturnValue(fakeSupabase({ id: "u1" }) as never)
    vi.mocked(resolveAILabEntitlement).mockResolvedValue({
      storeId: "s1",
      plan: "pro",
      isPro: true,
      aiPass: true,
      tier: "premium",
    })
    vi.mocked(generateHeroImage).mockResolvedValue("data:image/png;base64,AAAA")
    const res = await POST(postRequest({ basketId: "ai-lab-local-basket-draft", items, generateImage: true, promptHint: "weekend biscuit offer" }))
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.tier).toBe("premium")
    expect(json.imageLimitReached).toBe(false)
    expect(generateHeroImage).toHaveBeenCalledWith(expect.any(String), { tier: "premium", allowAIImage: true })
    expect(recordImage).toHaveBeenCalledOnce()
  })

  it("returns a clear error instead of a free fallback when a checked image reaches the monthly cap", async () => {
    vi.mocked(getServerSupabase).mockReturnValue(fakeSupabase({ id: "u1" }) as never)
    vi.mocked(resolveAILabEntitlement).mockResolvedValue({
      storeId: "s1",
      plan: "pro",
      isPro: true,
      aiPass: true,
      tier: "premium",
    })
    vi.mocked(countThisMonthsImages).mockResolvedValue(100_000)
    const res = await POST(postRequest({ basketId: "ai-lab-local-basket-draft", items, generateImage: true, promptHint: "weekend biscuit offer" }))
    expect(res.status).toBe(429)
    const json = await res.json()
    expect(json.error).toBe(AI_IMAGE_GENERATION_ERROR)
    expect(json.imageLimitReached).toBe(true)
    expect(generateHeroImage).not.toHaveBeenCalled()
    expect(recordImage).not.toHaveBeenCalled()
  })

  it("skips the paid image for a premium user who did not opt in (free hero)", async () => {
    // Distinct user id so this request gets its own rate-limit bucket (the in-memory
    // limiter is module-level and shared across tests; "u1" is already near the cap).
    vi.mocked(getServerSupabase).mockReturnValue(fakeSupabase({ id: "u2" }) as never)
    vi.mocked(resolveAILabEntitlement).mockResolvedValue({
      storeId: "s1",
      plan: "pro",
      isPro: true,
      aiPass: true,
      tier: "premium",
    })
    const res = await POST(postRequest({ basketId: "ai-lab-local-basket-draft", items }))
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.imageLimitReached).toBe(false)
    expect(generateHeroImage).toHaveBeenCalledWith(expect.any(String), { tier: "premium", allowAIImage: false })
    expect(recordImage).not.toHaveBeenCalled()
  })

  it("generates an AI image for any opted-in Pro user (AI Pass not required)", async () => {
    vi.mocked(getServerSupabase).mockReturnValue(fakeSupabase({ id: "u3" }) as never)
    vi.mocked(resolveAILabEntitlement).mockResolvedValue({
      storeId: "s1",
      plan: "pro",
      isPro: true,
      aiPass: false,
      tier: "standard",
    })
    vi.mocked(generateHeroImage).mockResolvedValue("data:image/png;base64,AAAA")
    const res = await POST(postRequest({ basketId: "ai-lab-local-basket-draft", items, generateImage: true, promptHint: "weekend biscuit offer" }))
    expect(res.status).toBe(200)
    expect(generateHeroImage).toHaveBeenCalledWith(expect.any(String), { tier: "standard", allowAIImage: true })
    expect(recordImage).toHaveBeenCalledOnce()
  })

  it("passes image direction choices into the internal hero prompt", async () => {
    vi.mocked(getServerSupabase).mockReturnValue(fakeSupabase({ id: "u5" }) as never)
    vi.mocked(resolveAILabEntitlement).mockResolvedValue({
      storeId: "s1",
      plan: "pro",
      isPro: true,
      aiPass: false,
      tier: "standard",
    })

    const res = await POST(postRequest({
      basketId: "ai-lab-local-basket-draft",
      items: [
        { product_name: "Dove Soap", price: 45, mrp: 60, unit: "100g" },
        { product_name: "Clinic Plus Shampoo", price: 99, mrp: 120, unit: "180ml" },
      ],
      generateImage: true,
      promptHint: "beauty products for women",
      imageDirection: {
        heroStyle: "people-products",
        vibe: "premium-clean",
        textStyle: "bold-3d-retail-title",
      },
    }))

    expect(res.status).toBe(200)
    const imagePrompt = vi.mocked(generateHeroImage).mock.calls.at(-1)?.[0] ?? ""
    expect(imagePrompt).toContain("Hero style: People + products")
    expect(imagePrompt).toContain("Vibe: Premium clean")
    expect(imagePrompt).toContain("Text style: Bold 3D retail title")
    expect(imagePrompt).toContain("Premium supermarket beauty and hygiene promotional hero image")
  })

  it("passes structured cleanup regenerate reasons into the internal hero prompt", async () => {
    vi.mocked(getServerSupabase).mockReturnValue(fakeSupabase({ id: "u6" }) as never)
    vi.mocked(resolveAILabEntitlement).mockResolvedValue({
      storeId: "s1",
      plan: "pro",
      isPro: true,
      aiPass: false,
      tier: "standard",
    })

    const res = await POST(postRequest({
      basketId: "ai-lab-local-basket-draft",
      items: [
        { product_name: "Dove Soap", price: 45, mrp: 60, unit: "100g" },
        { product_name: "Clinic Plus Shampoo", price: 99, mrp: 120, unit: "180ml" },
        { product_name: "Nivea Cream", price: 140, mrp: 180, unit: "100ml" },
      ],
      generateImage: true,
      promptHint: "festival offer",
      regenerateReason: "indian_market_style",
    }))

    expect(res.status).toBe(200)
    const imagePrompt = vi.mocked(generateHeroImage).mock.calls.at(-1)?.[0] ?? ""
    expect(imagePrompt).toContain("Use Indian supermarket/kirana/hypermarket promotional visual style, not global/foreign supermarket style.")
    expect(imagePrompt).toContain("Dominant basket category: beauty_personal_care")
  })

  it("returns the clear AI image error when the requested image provider fails", async () => {
    vi.mocked(getServerSupabase).mockReturnValue(fakeSupabase({ id: "u4" }) as never)
    vi.mocked(resolveAILabEntitlement).mockResolvedValue({
      storeId: "s1",
      plan: "pro",
      isPro: true,
      aiPass: false,
      tier: "standard",
    })
    vi.mocked(generateHeroImage).mockRejectedValueOnce(new Error(AI_IMAGE_GENERATION_ERROR))

    const res = await POST(postRequest({ basketId: "ai-lab-local-basket-draft", items, generateImage: true, promptHint: "weekend biscuit offer" }))

    expect(res.status).toBe(502)
    await expect(res.json()).resolves.toMatchObject({ error: AI_IMAGE_GENERATION_ERROR, code: "image_generation_failed" })
    expect(recordImage).not.toHaveBeenCalled()
  })

  it("works in dev preview without auth using client items", async () => {
    vi.stubEnv("NEXT_PUBLIC_DEV_PREVIEW", "1")
    const res = await POST(postRequest({ basketId: "ai-lab-local-basket-draft", items }))
    expect(res.status).toBe(200)
    expect(getServerSupabase).not.toHaveBeenCalled()
  })
})
