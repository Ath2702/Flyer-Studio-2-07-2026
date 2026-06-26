import { describe, expect, it } from "vitest"

import {
  HERO_MIXED_PRESET,
  MOSAIC_SPICE_PRESET,
  getMixedPreset,
  layoutSlotCount,
  type MixedGridPreset,
} from "@/lib/grid-presets"

// Assert a preset has no overlapping cells and stays within its column/row bounds.
function assertValidTiling(preset: MixedGridPreset) {
  const seen = new Set<string>()
  for (const slot of preset.slots) {
    expect(slot.col).toBeGreaterThanOrEqual(0)
    expect(slot.row).toBeGreaterThanOrEqual(0)
    expect(slot.col + slot.colSpan).toBeLessThanOrEqual(preset.columns)
    expect(slot.row + slot.rowSpan).toBeLessThanOrEqual(preset.rows)
    for (let r = slot.row; r < slot.row + slot.rowSpan; r += 1) {
      for (let c = slot.col; c < slot.col + slot.colSpan; c += 1) {
        const key = `${c},${r}`
        expect(seen.has(key)).toBe(false)
        seen.add(key)
      }
    }
  }
  return seen.size
}

describe("getMixedPreset", () => {
  it("returns null for non-mixed layout types", () => {
    expect(getMixedPreset("uniform_5x3", 5)).toBeNull()
    expect(getMixedPreset(undefined, 5)).toBeNull()
  })

  it("keeps the hand-tuned canonical preset at its design count", () => {
    expect(getMixedPreset("mosaic_spice", 10)).toBe(MOSAIC_SPICE_PRESET)
    expect(getMixedPreset("hero_mixed", 9)).toBe(HERO_MIXED_PRESET)
    // No count → canonical too (back-compat).
    expect(getMixedPreset("mosaic_spice")).toBe(MOSAIC_SPICE_PRESET)
  })

  it("builds a clean, gap-free 5-product mosaic (one feature + four cards)", () => {
    const preset = getMixedPreset("mosaic_spice", 5)!
    expect(preset.slots).toHaveLength(5)
    // 2x2 feature + 4 singles = 8 cells = 4 columns x 2 rows, fully tiled.
    expect(preset.columns * preset.rows).toBe(8)
    expect(assertValidTiling(preset)).toBe(8)
    expect(preset.slots[0]).toMatchObject({ slot: 0, colSpan: 2, rowSpan: 2 })
  })

  it("builds clean tilings for other small counts (3 and 7)", () => {
    const three = getMixedPreset("hero_mixed", 3)!
    expect(three.slots).toHaveLength(3)
    expect(assertValidTiling(three)).toBe(three.columns * three.rows)

    const seven = getMixedPreset("hero_mixed", 7)!
    expect(seven.slots).toHaveLength(7)
    // 7 + 3 (feature extra) = 10 cells → 5x2, no gaps.
    expect(seven.columns * seven.rows).toBe(10)
    expect(assertValidTiling(seven)).toBe(10)
  })

  it("builds distinct readable Mosaic and Hero Mixed layouts for 15 products", () => {
    const mosaic = getMixedPreset("mosaic_spice", 15)!
    const heroMixed = getMixedPreset("hero_mixed", 15)!

    expect(mosaic.slots).toHaveLength(15)
    expect(heroMixed.slots).toHaveLength(15)
    expect(mosaic.columns).toBe(5)
    expect(mosaic.rows).toBe(4)
    expect(heroMixed.columns).toBe(4)
    expect(heroMixed.rows).toBe(5)
    expect(mosaic.slots).not.toEqual(heroMixed.slots)
    expect(assertValidTiling(mosaic)).toBe(mosaic.columns * mosaic.rows)
    expect(assertValidTiling(heroMixed)).toBe(heroMixed.columns * heroMixed.rows)
    expect(mosaic.slots.some((slot) => slot.colSpan >= 2 && slot.rowSpan >= 2)).toBe(true)
    expect(heroMixed.slots[0]).toMatchObject({ slot: 0, col: 0, row: 0, colSpan: 2, rowSpan: 2 })
  })

  it("never overlaps and caps an extreme count at the safety maximum", () => {
    const huge = getMixedPreset("mosaic_spice", 999)!
    expect(huge.slots.length).toBeLessThanOrEqual(16)
    assertValidTiling(huge)
  })

  it("layoutSlotCount reflects the adaptive product count", () => {
    expect(layoutSlotCount("mosaic_spice", 5)).toBe(5)
    expect(layoutSlotCount("hero_mixed", 7)).toBe(7)
    expect(layoutSlotCount("uniform_4x3", 12)).toBeNull()
  })
})
