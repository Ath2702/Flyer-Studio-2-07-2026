import { describe, expect, it } from "vitest"

import { contrastRatio, ensureContrast, hexToRgb, meetsContrast, normalizeHex, rgbToHex } from "@/lib/palette/contrast"

describe("palette contrast", () => {
  it("computes known WCAG contrast ratios", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 0)
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 5)
    // order-independent
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(contrastRatio("#FFFFFF", "#000000"), 5)
  })

  it("normalizes shorthand and malformed hex", () => {
    expect(normalizeHex("#fff")).toBe("#FFFFFF")
    expect(normalizeHex("abc")).toBe("#AABBCC")
    expect(normalizeHex("not-a-color")).toBe("#000000")
  })

  it("round-trips hex <-> rgb", () => {
    expect(rgbToHex(hexToRgb("#ED1648"))).toBe("#ED1648")
  })

  it("meetsContrast reflects AA threshold", () => {
    expect(meetsContrast("#FFFFFF", "#000000")).toBe(true)
    expect(meetsContrast("#FFFF00", "#FFFFFF")).toBe(false)
  })

  it("ensureContrast raises a failing pair to at least the target ratio", () => {
    // yellow text on white fails badly; should be darkened to pass 4.5:1.
    const fixed = ensureContrast("#FFFF00", "#FFFFFF", 4.5)
    expect(contrastRatio(fixed, "#FFFFFF")).toBeGreaterThanOrEqual(4.5)
  })

  it("ensureContrast leaves an already-passing pair unchanged", () => {
    expect(ensureContrast("#000000", "#FFFFFF", 4.5)).toBe("#000000")
  })

  it("is deterministic", () => {
    expect(ensureContrast("#FFFF00", "#FFFFFF", 4.5)).toBe(ensureContrast("#FFFF00", "#FFFFFF", 4.5))
  })
})
