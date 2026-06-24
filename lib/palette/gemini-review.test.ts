import { describe, expect, it } from "vitest"

import { applyConstrainedSuggestion, reviewPaletteWithGemini } from "@/lib/palette/gemini-review"
import { buildPaletteWrapper } from "@/lib/palette/wrapper"
import type { TemplateStyle } from "@/lib/types"

const PALETTE: TemplateStyle = {
  primary_color: "#166534",
  accent_color: "#FACC15",
  price_badge_color: "#B91C1C",
  discount_badge_bg: "#15803D",
  grid_border_color: "#84CC16",
  grid_bg: "#F7FEE7",
  card_bg: "#FFFFFF",
  footer_bg: "#14532D",
  footer_text_color: "#FFFFFF",
  footer_accent_color: "#BEF264",
}

describe("applyConstrainedSuggestion", () => {
  it("accepts a small in-bounds nudge to a correctable role", () => {
    const { palette, changed } = applyConstrainedSuggestion(PALETTE, { primary_color: "#1A6B3A" })
    expect(changed).toBe(true)
    expect(palette.primary_color).toBe("#1A6B3A")
  })

  it("rejects an out-of-bounds 'correction' (really a new colour)", () => {
    const { palette, warnings } = applyConstrainedSuggestion(PALETTE, { primary_color: "#FF00FF" })
    expect(palette.primary_color).toBe("#166534")
    expect(warnings).toContain("gemini-rejected-primary_color-out-of-bounds")
  })

  it("rejects invalid hex", () => {
    const { palette, warnings } = applyConstrainedSuggestion(PALETTE, { accent_color: "not-a-hex" })
    expect(palette.accent_color).toBe("#FACC15")
    expect(warnings).toContain("gemini-rejected-accent_color-invalid")
  })

  it("never touches retail-convention roles (price/discount/card)", () => {
    const { palette } = applyConstrainedSuggestion(PALETTE, {
      price_badge_color: "#000000",
      card_bg: "#000000",
    } as never)
    expect(palette.price_badge_color).toBe("#B91C1C")
    expect(palette.card_bg).toBe("#FFFFFF")
  })
})

describe("reviewPaletteWithGemini", () => {
  it("skips cleanly when no API key is configured", async () => {
    const wrapper = buildPaletteWrapper({ palette: PALETTE })
    const result = await reviewPaletteWithGemini(wrapper, { apiKey: "" })
    expect(result.changed).toBe(false)
    expect(result.warnings).toContain("gemini-skipped-no-key")
    expect(result.palette).toEqual(wrapper.palette)
    expect(result.palette).toMatchObject(PALETTE)
  })
})
