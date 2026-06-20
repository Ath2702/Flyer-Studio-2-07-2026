import { describe, expect, it } from "vitest"

import { normalizeTemplatePalette } from "@/lib/template-palette"

describe("normalizeTemplatePalette", () => {
  it("accepts auto palette style_json wrappers while preserving flat palette compatibility", () => {
    const style = normalizeTemplatePalette({
      palette_source: "auto_v1",
      extracted_colors: [],
      confidence_score: 0.9,
      warnings: [],
      palette: {
        primary_color: "#166534",
        accent_color: "#FACC15",
        price_badge_color: "#ED1648",
        discount_badge_bg: "#15803D",
        grid_border_color: "#84CC16",
        grid_bg: "#F7FEE7",
        card_bg: "#FFFFFF",
        footer_bg: "#14532D",
        footer_text_color: "#FFFFFF",
        footer_accent_color: "#BEF264",
      },
    } as never)

    expect(style.primary_color).toBe("#166534")
    expect(style.grid_bg).toBe("#F7FEE7")
    expect(style.footer_bg).toBe("#14532D")
  })
})
