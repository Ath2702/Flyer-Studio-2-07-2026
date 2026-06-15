import { describe, expect, it } from "vitest"

import { validateFlyerCopy } from "@/lib/ai-lab/copy-validation"

const baseCopy = {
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
  recommended_layout: "uniform-grid",
}

describe("validateFlyerCopy", () => {
  it("keeps a valid generated Studio palette", () => {
    const result = validateFlyerCopy(
      {
        ...baseCopy,
        palette: {
          primary_color: "#7C2D12",
          accent_color: "#FACC15",
          grid_bg: "#FFF7ED",
          card_bg: "#FFFBEB",
          grid_border_color: "#FB923C",
          price_badge_color: "#B91C1C",
          discount_badge_bg: "#15803D",
          footer_bg: "#431407",
          footer_text_color: "#FFF7ED",
          footer_accent_color: "#FDE68A",
        },
      },
      "{}",
      "Test"
    )

    expect(result.palette).toMatchObject({
      grid_bg: "#FFF7ED",
      card_bg: "#FFFBEB",
      footer_accent_color: "#FDE68A",
    })
  })

  it("accepts the complete AI flyer palette field names and normalizes editor aliases", () => {
    const result = validateFlyerCopy(
      {
        ...baseCopy,
        palette: {
          primary_color: "#0F766E",
          accent_color: "#FACC15",
          header_background_color: "#14532D",
          product_area_background_color: "#ECFDF5",
          product_card_background_color: "#FFF7ED",
          card_background_color: "#FEFCE8",
          grid_border_color: "#84CC16",
          price_badge_color: "#EA580C",
          discount_badge_color: "#166534",
          mrp_badge_color: "#F59E0B",
          date_badge_color: "#FACC15",
          footer_background_color: "#14532D",
          footer_text_color: "#FFFFFF",
          footer_accent_color: "#FDE68A",
        },
      },
      "{}",
      "Test"
    )

    expect(result.palette).toMatchObject({
      primary_color: "#0F766E",
      accent_color: "#FACC15",
      grid_bg: "#ECFDF5",
      card_bg: "#FFF7ED",
      grid_border_color: "#84CC16",
      price_badge_color: "#EA580C",
      discount_badge_bg: "#166534",
      footer_bg: "#14532D",
      footer_text_color: "#FFFFFF",
      footer_accent_color: "#FDE68A",
      product_area_background_color: "#ECFDF5",
      product_card_background_color: "#FFF7ED",
      card_background_color: "#FEFCE8",
      discount_badge_color: "#166534",
      mrp_badge_color: "#F59E0B",
      date_badge_color: "#FACC15",
      footer_background_color: "#14532D",
    })
  })

  it("derives a palette fallback from legacy color fields", () => {
    const result = validateFlyerCopy(baseCopy, "{}", "Test")

    expect(result.palette).toMatchObject({
      primary_color: baseCopy.primary_color,
      accent_color: baseCopy.accent_color,
      grid_bg: baseCopy.product_area_background,
      card_bg: baseCopy.card_background_color,
      grid_border_color: baseCopy.accent_color,
      price_badge_color: baseCopy.price_badge_color,
      discount_badge_bg: baseCopy.offer_badge_color,
      footer_bg: baseCopy.footer_background_color,
      footer_text_color: baseCopy.footer_text_color,
      footer_accent_color: baseCopy.accent_color,
    })
  })

  it("rejects invalid generated palette colors", () => {
    expect(() =>
      validateFlyerCopy(
        {
          ...baseCopy,
          palette: {
            primary_color: "#7C2D12",
            accent_color: "#FACC15",
            grid_bg: "orange",
            card_bg: "#FFFBEB",
            grid_border_color: "#FB923C",
            price_badge_color: "#B91C1C",
            discount_badge_bg: "#15803D",
            footer_bg: "#431407",
            footer_text_color: "#FFF7ED",
            footer_accent_color: "#FDE68A",
          },
        },
        "{}",
        "Test"
      )
    ).toThrow("palette.grid_bg")
  })
})
