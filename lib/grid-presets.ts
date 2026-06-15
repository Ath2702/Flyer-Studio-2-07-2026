import type { ProductCardSize, ProductGridLayoutType } from "@/lib/types"

// One placed cell in a mixed grid. col/row are 0-based; spans are in grid cells.
export interface MixedSlot {
  slot: number
  col: number
  row: number
  colSpan: number
  rowSpan: number
}

export interface MixedGridPreset {
  type: Extract<ProductGridLayoutType, "mosaic_spice" | "hero_mixed">
  columns: number
  rows: number
  slots: MixedSlot[]
}

// Mosaic Spice Grid — 4 columns x 4 rows, 10 products, perfectly tiled
// (no gaps, no overlap). One large 2x2 feature, one tall 1x2, two wide 2x1,
// the rest small 1x1.
export const MOSAIC_SPICE_PRESET: MixedGridPreset = {
  type: "mosaic_spice",
  columns: 4,
  rows: 4,
  slots: [
    { slot: 3, col: 0, row: 0, colSpan: 2, rowSpan: 2 }, // large feature
    { slot: 1, col: 2, row: 0, colSpan: 1, rowSpan: 2 }, // tall
    { slot: 0, col: 3, row: 0, colSpan: 1, rowSpan: 1 },
    { slot: 2, col: 3, row: 1, colSpan: 1, rowSpan: 1 },
    { slot: 4, col: 0, row: 2, colSpan: 1, rowSpan: 1 },
    { slot: 5, col: 1, row: 2, colSpan: 1, rowSpan: 1 },
    { slot: 6, col: 2, row: 2, colSpan: 1, rowSpan: 1 },
    { slot: 7, col: 3, row: 2, colSpan: 1, rowSpan: 1 },
    { slot: 8, col: 0, row: 3, colSpan: 2, rowSpan: 1 }, // wide
    { slot: 9, col: 2, row: 3, colSpan: 2, rowSpan: 1 }, // wide
  ],
}

// Hero Mixed Grid — 4 columns x 3 rows, 9 products. First product is a large
// 2x2 feature; the rest are small cards filling the remaining cells.
export const HERO_MIXED_PRESET: MixedGridPreset = {
  type: "hero_mixed",
  columns: 4,
  rows: 3,
  slots: [
    { slot: 0, col: 0, row: 0, colSpan: 2, rowSpan: 2 }, // large feature
    { slot: 1, col: 2, row: 0, colSpan: 1, rowSpan: 1 },
    { slot: 2, col: 3, row: 0, colSpan: 1, rowSpan: 1 },
    { slot: 3, col: 2, row: 1, colSpan: 1, rowSpan: 1 },
    { slot: 4, col: 3, row: 1, colSpan: 1, rowSpan: 1 },
    { slot: 5, col: 0, row: 2, colSpan: 1, rowSpan: 1 },
    { slot: 6, col: 1, row: 2, colSpan: 1, rowSpan: 1 },
    { slot: 7, col: 2, row: 2, colSpan: 1, rowSpan: 1 },
    { slot: 8, col: 3, row: 2, colSpan: 1, rowSpan: 1 },
  ],
}

export function getMixedPreset(type: ProductGridLayoutType | undefined): MixedGridPreset | null {
  if (type === "mosaic_spice") return MOSAIC_SPICE_PRESET
  if (type === "hero_mixed") return HERO_MIXED_PRESET
  return null
}

export function isMixedLayout(type: ProductGridLayoutType | undefined): boolean {
  return type === "mosaic_spice" || type === "hero_mixed"
}

// How many product slots a layout shows. Mixed layouts are capped at their
// preset slot count; uniform layouts show everything (null = no cap).
export function layoutSlotCount(type: ProductGridLayoutType | undefined): number | null {
  const preset = getMixedPreset(type)
  return preset ? preset.slots.length : null
}

// Derive a size bucket from a slot's spans so the card can scale its price/name.
export function slotSize(slot: Pick<MixedSlot, "colSpan" | "rowSpan">): ProductCardSize {
  if (slot.colSpan >= 2 && slot.rowSpan >= 2) return "large"
  if (slot.rowSpan >= 2) return "tall"
  if (slot.colSpan >= 2) return "wide"
  return "small"
}

// Columns used by the uniform layouts so the editor can apply them.
export function uniformColumns(type: ProductGridLayoutType): 4 | 5 | null {
  if (type === "uniform_4x3") return 4
  if (type === "uniform_5x3") return 5
  return null
}
