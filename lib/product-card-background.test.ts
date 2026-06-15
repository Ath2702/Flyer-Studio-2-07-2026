import { describe, expect, it } from "vitest"

import {
  DEFAULT_PRODUCT_CARD_BACKGROUND,
  resolveProductCardBackground,
} from "@/lib/product-card-background"

describe("resolveProductCardBackground", () => {
  it("uses the global card background when a product only has the default white state", () => {
    expect(
      resolveProductCardBackground({
        productOverrideBackground: DEFAULT_PRODUCT_CARD_BACKGROUND,
        globalCardBackground: "#B03636",
        templateCardBackground: "#FDE68A",
      })
    ).toBe("#B03636")
  })

  it("lets an explicit product background override beat the flyer/global background", () => {
    expect(
      resolveProductCardBackground({
        productOverrideBackground: "#22C55E",
        productOverrideEnabled: true,
        globalCardBackground: "#B03636",
        templateCardBackground: "#FDE68A",
      })
    ).toBe("#22C55E")
  })

  it("lets an explicitly chosen product white override beat the flyer/global background", () => {
    expect(
      resolveProductCardBackground({
        productOverrideBackground: "#FFFFFF",
        productOverrideEnabled: true,
        globalCardBackground: "#B03636",
        templateCardBackground: "#FDE68A",
      })
    ).toBe("#FFFFFF")
  })

  it("uses the template background when no product or flyer/global override exists", () => {
    expect(
      resolveProductCardBackground({
        productOverrideBackground: DEFAULT_PRODUCT_CARD_BACKGROUND,
        templateCardBackground: "#FDE68A",
      })
    ).toBe("#FDE68A")
  })

  it("falls back to hardcoded white only when every configured source is empty", () => {
    expect(resolveProductCardBackground({})).toBe(DEFAULT_PRODUCT_CARD_BACKGROUND)
  })
})
