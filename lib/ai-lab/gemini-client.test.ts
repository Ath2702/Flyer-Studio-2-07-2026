import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { generateFlyerCopy, generateHeroImage, generateHeroImageNanoBanana } from "@/lib/ai-lab/gemini-client"

function geminiTextResponse(text: string) {
  return {
    ok: true,
    json: async () => ({
      candidates: [{ content: { parts: [{ text }] } }],
    }),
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

describe("Gemini AI Lab client", () => {
  beforeEach(() => {
    vi.stubEnv("GEMINI_API_KEY", "test-key")
    vi.stubGlobal("fetch", vi.fn())
    vi.spyOn(console, "info").mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("parses a valid Gemini JSON response", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(geminiTextResponse(JSON.stringify(validCopy)))

    await expect(generateFlyerCopy("prompt")).resolves.toMatchObject(validCopy)
  })

  it("throws a descriptive error when Gemini returns invalid JSON", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(geminiTextResponse("not json"))

    await expect(generateFlyerCopy("prompt")).rejects.toThrow("Gemini returned invalid JSON")
  })

  it("throws a validation error when required color fields are missing", async () => {
    const invalid = { ...validCopy }
    delete (invalid as Partial<typeof validCopy>).primary_color
    vi.mocked(fetch).mockResolvedValueOnce(geminiTextResponse(JSON.stringify(invalid)))

    await expect(generateFlyerCopy("prompt")).rejects.toThrow("primary_color")
  })

  it("falls back to Pollinations when Imagen fails", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      text: async () => "Imagen unavailable",
    } as Response)

    const url = await generateHeroImage("festive banner")

    expect(url).toMatch(/^https:\/\/image\.pollinations\.ai\/prompt\//)
    expect(decodeURIComponent(url)).toContain("festive banner")
  })

  it("requests a 16:9 output aspect ratio from Nano Banana", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ inlineData: { mimeType: "image/png", data: "AAAA" } }],
            },
          },
        ],
      }),
    } as Response)

    await expect(generateHeroImageNanoBanana("supermarket hero")).resolves.toBe("data:image/png;base64,AAAA")
    const body = JSON.parse(vi.mocked(fetch).mock.calls[0][1]?.body as string)

    expect(body.generationConfig.imageConfig.aspectRatio).toBe("16:9")
    expect(body.generationConfig.responseModalities).toEqual(["IMAGE"])
  })
})
