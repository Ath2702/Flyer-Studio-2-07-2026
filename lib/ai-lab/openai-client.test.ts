import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { generateFlyerCopyOpenAI, generateHeroImageOpenAI, openAIConfigured } from "@/lib/ai-lab/openai-client"

function openAITextResponse(content: string) {
  return {
    ok: true,
    json: async () => ({ choices: [{ message: { content } }] }),
  } as Response
}

const validCopy = {
  offer_headline: "WEEKEND SAVINGS",
  offer_subheadline: "Fresh deals for your family",
  offer_date_text: "Valid 13-15 Jun 2026",
  primary_color: "#E53935",
  accent_color: "#FFD600",
  card_background_color: "#FFF7ED",
  product_area_background: "#FDE68A",
  footer_background_color: "#7F1D1D",
  footer_text_color: "#FFFFFF",
  price_badge_color: "#DC2626",
  offer_badge_color: "#16A34A",
  recommended_layout: "uniform-grid",
}

describe("OpenAI AI Lab client", () => {
  beforeEach(() => {
    vi.stubEnv("OPENAI_API_KEY", "test-key")
    vi.stubGlobal("fetch", vi.fn())
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("reports configured when the key is present", () => {
    expect(openAIConfigured()).toBe(true)
  })

  it("parses a valid OpenAI JSON response", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(openAITextResponse(JSON.stringify(validCopy)))
    await expect(generateFlyerCopyOpenAI("prompt")).resolves.toMatchObject(validCopy)
  })

  it("throws a descriptive error when OpenAI returns invalid JSON", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(openAITextResponse("not json"))
    await expect(generateFlyerCopyOpenAI("prompt")).rejects.toThrow("OpenAI returned invalid JSON")
  })

  it("throws a validation error when a required color field is missing", async () => {
    const invalid = { ...validCopy } as Partial<typeof validCopy>
    delete invalid.primary_color
    vi.mocked(fetch).mockResolvedValueOnce(openAITextResponse(JSON.stringify(invalid)))
    await expect(generateFlyerCopyOpenAI("prompt")).rejects.toThrow("primary_color")
  })

  it("throws when the API key is missing", async () => {
    vi.stubEnv("OPENAI_API_KEY", "")
    await expect(generateFlyerCopyOpenAI("prompt")).rejects.toThrow("OPENAI_API_KEY")
  })

  it("returns null (caller falls back) when the image API fails", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: false, text: async () => "no" } as Response)
    await expect(generateHeroImageOpenAI("banner")).resolves.toBeNull()
  })
})
