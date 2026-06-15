import { describe, expect, it } from "vitest"

import { buildLanguagePrompt, toFlyerLanguage } from "@/lib/ai-lab/hero-language-rules"

describe("toFlyerLanguage", () => {
  it("only selects Marathi for an explicit 'mr'", () => {
    expect(toFlyerLanguage("mr")).toBe("mr")
    expect(toFlyerLanguage("en")).toBe("en")
    expect(toFlyerLanguage("hi")).toBe("en")
    expect(toFlyerLanguage(undefined)).toBe("en")
    expect(toFlyerLanguage("")).toBe("en")
  })
})

describe("buildLanguagePrompt — English (default)", () => {
  const { positive, negative } = buildLanguagePrompt("en")

  it("blocks Hindi / Marathi / Devanagari text", () => {
    expect(negative).toContain("No Hindi text")
    expect(negative).toContain("No Marathi text")
    expect(negative).toContain("No Devanagari script")
  })

  it("prefers English-only, blank-label packaging", () => {
    expect(positive.toLowerCase()).toContain("english-only")
    expect(positive.toLowerCase()).toContain("blank-label")
  })

  it("blocks fake brand names and random packaging text", () => {
    expect(negative.toLowerCase()).toContain("no fake brand names")
    expect(negative.toLowerCase()).toContain("no random packaging text")
  })
})

describe("buildLanguagePrompt — Marathi", () => {
  const { positive, negative } = buildLanguagePrompt("mr")

  it("lets the app render Marathi text but avoids fake labels in the image", () => {
    expect(positive.toLowerCase()).toContain("marathi")
    expect(negative.toLowerCase()).toContain("no fake product labels")
    // Marathi mode must NOT carry the English-only Devanagari blocks.
    expect(negative).not.toContain("No Devanagari script")
  })
})
