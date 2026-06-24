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

  it("accepts requested style_json.palette_custom role names", () => {
    const style = normalizeTemplatePalette({
      palette_source: "hero-auto",
      palette_last_generated: "2026-06-23T00:00:00.000Z",
      palette_custom: {
        heroDominant: "#0F766E",
        heroBackground: "#CCFBF1",
        heroSecondary: "#0E7490",
        accent: "#22C55E",
        gridBackground: "#0B534D",
        gridGutter: "#083F3A",
        gridBorder: "#22C55E",
        footerBackground: "#0E7490",
        footerText: "#FFFFFF",
        footerAccent: "#6FD996",
        priceBadgeBackground: "#0F766E",
        priceBadgeText: "#FFFFFF",
        dateBadgeBackground: "#22C55E",
        dateBadgeText: "#052E16",
        cardBackground: "#F0FDFA",
        cardBorder: "#99F6E4",
      },
    } as never)

    expect(style.primary_color).toBe("#0F766E")
    expect(style.accent_color).toBe("#22C55E")
    expect(style.price_badge_color).toBe("#0F766E")
    expect(style.date_badge_color).toBe("#22C55E")
    expect(style.grid_bg).toBe("#0B534D")
    expect(style.product_area_background_color).toBe("#0B534D")
    expect(style.grid_border_color).toBe("#22C55E")
    expect(style.card_bg).toBe("#FFFFFF")
    expect(style.product_name_background_color).toBe("#F0FDFA")
    expect(style.footer_bg).toBe("#0E7490")
    expect(style.footer_text_color).toBe("#FFFFFF")
    expect(style.footer_accent_color).toBe("#6FD996")
  })
})
