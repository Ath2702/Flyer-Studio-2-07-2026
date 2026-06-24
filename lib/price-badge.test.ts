import { describe, expect, it } from "vitest"

import { normalizePricingSettings } from "@/lib/discount"
import { DEFAULT_PRICE_BADGE_COLOR } from "@/lib/price-badge"

describe("price badge fallback color", () => {
  it("is #C61515", () => {
    expect(DEFAULT_PRICE_BADGE_COLOR).toBe("#C61515")
  })

  it("falls back to #C61515 only when no explicit price color exists", () => {
    expect(normalizePricingSettings({}, undefined).price_badge_color).toBe("#C61515")
  })

  it("keeps an explicit price color instead of the red fallback", () => {
    expect(normalizePricingSettings({ price_badge_color: "#123456" }, undefined).price_badge_color).toBe("#123456")
  })
})
