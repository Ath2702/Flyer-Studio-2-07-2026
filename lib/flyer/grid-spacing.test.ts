import { describe, expect, it } from "vitest"

import { resolveGridGutter, resolveGridOuterPadding } from "@/lib/flyer/grid-spacing"

describe("resolveGridGutter", () => {
  it("scales the gutter by paper size (A5 < A4 < A3)", () => {
    const a5 = resolveGridGutter("A5", 6)
    const a4 = resolveGridGutter("A4", 6)
    const a3 = resolveGridGutter("A3", 6)
    expect(a5).toBeLessThan(a4)
    expect(a4).toBeLessThan(a3)
    // Within the task's suggested 4–8px band for a 6px base spacing.
    expect(a5).toBeGreaterThanOrEqual(4)
    expect(a3).toBeLessThanOrEqual(8)
  })

  it("treats Social proportionally to A4", () => {
    expect(resolveGridGutter("Social", 6)).toBe(resolveGridGutter("A4", 6))
  })

  it("respects the card-spacing slider as the base (larger spacing → larger gutter)", () => {
    expect(resolveGridGutter("A4", 12)).toBeGreaterThan(resolveGridGutter("A4", 6))
  })

  it("always returns a visible gutter and never collapses to zero", () => {
    expect(resolveGridGutter("A4", 0)).toBeGreaterThanOrEqual(3)
    expect(resolveGridGutter("A4", undefined)).toBeGreaterThanOrEqual(3)
    expect(resolveGridGutter(undefined, 6)).toBeGreaterThanOrEqual(3)
  })

  it("clamps very large spacing", () => {
    expect(resolveGridGutter("A3", 1000)).toBeLessThanOrEqual(40)
  })
})

describe("resolveGridOuterPadding", () => {
  it("returns paper-scaled outer padding within the 8–14px band", () => {
    expect(resolveGridOuterPadding("A5")).toBe(8)
    expect(resolveGridOuterPadding("A4")).toBe(12)
    expect(resolveGridOuterPadding("A3")).toBe(14)
    expect(resolveGridOuterPadding("Social")).toBe(12)
  })

  it("falls back to the A4 default for an unknown size", () => {
    expect(resolveGridOuterPadding(undefined)).toBe(12)
  })
})
