import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/generate-template/route"

describe("generate-template route", () => {
  const originalKey = process.env.GEMINI_API_KEY

  beforeEach(() => {
    vi.restoreAllMocks()
    delete process.env.GEMINI_API_KEY
  })

  afterEach(() => {
    process.env.GEMINI_API_KEY = originalKey
  })

  it("rejects empty themes", async () => {
    const response = await POST(new Request("http://test.local/api/generate-template", { method: "POST", body: JSON.stringify({ theme: "" }) }) as never)

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ error: "Theme required" })
  })

  it("returns a friendly setup error when Gemini is not configured", async () => {
    const response = await POST(
      new Request("http://test.local/api/generate-template", { method: "POST", body: JSON.stringify({ theme: "Diwali Sale" }) }) as never
    )

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toMatchObject({
      error: "GEMINI_API_KEY not configured",
      setupPath: "/store",
    })
  })

  it("turns a Gemini JSON blueprint into a local template payload", async () => {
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

    const response = await POST(
      new Request("http://test.local/api/generate-template", {
        method: "POST",
        body: JSON.stringify({ theme: "Diwali Sale", productSlots: 8 }),
      }) as never
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      slug: "diwali-mega-sale",
      product_slots: 8,
      hero_image_url: expect.stringContaining("https://image.pollinations.ai/prompt/"),
    })
  })
})
