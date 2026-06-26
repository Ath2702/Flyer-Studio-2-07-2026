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

// Canonical hand-tuned counts. When the flyer has exactly this many products we
// keep the original perfectly-tiled preset; any other count is generated below.
const MOSAIC_DESIGN_COUNT = MOSAIC_SPICE_PRESET.slots.length // 10
const HERO_DESIGN_COUNT = HERO_MIXED_PRESET.slots.length // 9
const FULL_FLYER_MIXED_COUNT = 15
// Safety cap so an absurd product count can't generate a runaway grid.
export const MIXED_PRESET_MAX = 16

function occupiedCells(slots: MixedSlot[]) {
  const occupied = new Set<string>()
  slots.forEach((slot) => {
    for (let row = slot.row; row < slot.row + slot.rowSpan; row += 1) {
      for (let col = slot.col; col < slot.col + slot.colSpan; col += 1) {
        occupied.add(`${col},${row}`)
      }
    }
  })
  return occupied
}

function fillRemainingSlots(startSlot: number, count: number, columns: number, rows: number, occupied: Set<string>): MixedSlot[] {
  const slots: MixedSlot[] = []
  let slot = startSlot
  for (let row = 0; row < rows && slot < count; row += 1) {
    for (let col = 0; col < columns && slot < count; col += 1) {
      if (occupied.has(`${col},${row}`)) continue
      occupied.add(`${col},${row}`)
      slots.push({ slot, col, row, colSpan: 1, rowSpan: 1 })
      slot += 1
    }
  }
  return slots
}

function buildFullFlyerMosaicPreset(): MixedGridPreset {
  const columns = 5
  const rows = 4
  const featured: MixedSlot[] = [
    { slot: 0, col: 2, row: 1, colSpan: 2, rowSpan: 2 },
    { slot: 1, col: 0, row: 0, colSpan: 1, rowSpan: 2 },
    { slot: 2, col: 3, row: 0, colSpan: 2, rowSpan: 1 },
  ]
  return {
    type: "mosaic_spice",
    columns,
    rows,
    slots: [...featured, ...fillRemainingSlots(3, FULL_FLYER_MIXED_COUNT, columns, rows, occupiedCells(featured))],
  }
}

function buildFullFlyerHeroMixedPreset(): MixedGridPreset {
  const columns = 4
  const rows = 5
  const featured: MixedSlot[] = [
    { slot: 0, col: 0, row: 0, colSpan: 2, rowSpan: 2 },
    { slot: 1, col: 2, row: 0, colSpan: 2, rowSpan: 1 },
    { slot: 2, col: 2, row: 1, colSpan: 2, rowSpan: 1 },
  ]
  return {
    type: "hero_mixed",
    columns,
    rows,
    slots: [...featured, ...fillRemainingSlots(3, FULL_FLYER_MIXED_COUNT, columns, rows, occupiedCells(featured))],
  }
}

// Place a 2x2 "feature" (first product) at the top-left, then fill the remaining
// products as 1x1 cells in reading order. Guaranteed no overlap; cells are filled
// contiguously so any leftover cells are only ever trailing (handled as
// Add-product slots by the renderer).
function placeFeatureGrid(
  type: MixedGridPreset["type"],
  count: number,
  columns: number,
  rows: number
): MixedGridPreset {
  const slots: MixedSlot[] = [{ slot: 0, col: 0, row: 0, colSpan: 2, rowSpan: 2 }]
  const occupied = new Set<string>(["0,0", "1,0", "0,1", "1,1"])
  let placed = 1
  for (let row = 0; row < rows && placed < count; row += 1) {
    for (let col = 0; col < columns && placed < count; col += 1) {
      if (occupied.has(`${col},${row}`)) continue
      slots.push({ slot: placed, col, row, colSpan: 1, rowSpan: 1 })
      occupied.add(`${col},${row}`)
      placed += 1
    }
  }
  return { type, columns, rows, slots }
}

// Plain 1x1 tiling fallback (still a "mixed" type but uniform-looking) for counts
// that cannot host a clean 2x2 feature without gaps.
function placePlainGrid(
  type: MixedGridPreset["type"],
  count: number,
  columns: number,
  rows: number
): MixedGridPreset {
  const slots: MixedSlot[] = Array.from({ length: count }, (_, index) => ({
    slot: index,
    col: index % columns,
    row: Math.floor(index / columns),
    colSpan: 1,
    rowSpan: 1,
  }))
  return { type, columns, rows, slots }
}

// Build a mixed preset for an arbitrary product count. Prefers a clean 2x2
// feature tiling (no gaps); falls back to a plain grid when the count can't be
// tiled cleanly with a feature.
function buildMixedPreset(type: MixedGridPreset["type"], count: number): MixedGridPreset {
  if (count === FULL_FLYER_MIXED_COUNT) {
    return type === "mosaic_spice" ? buildFullFlyerMosaicPreset() : buildFullFlyerHeroMixedPreset()
  }

  const colCandidates = [4, 5, 3]
  // A 2x2 feature replaces one product with four cells, so total cells = count + 3.
  const totalCells = count + 3
  for (const columns of colCandidates) {
    if (totalCells % columns !== 0) continue
    const rows = totalCells / columns
    if (rows >= 2) return placeFeatureGrid(type, count, columns, rows)
  }
  // No clean feature tiling — lay the products out in a plain grid.
  for (const columns of colCandidates) {
    if (count % columns === 0) return placePlainGrid(type, count, columns, count / columns)
  }
  const columns = count < 3 ? Math.max(1, count) : 4
  return placePlainGrid(type, count, columns, Math.max(1, Math.ceil(count / columns)))
}

export function getMixedPreset(type: ProductGridLayoutType | undefined, count?: number): MixedGridPreset | null {
  if (type !== "mosaic_spice" && type !== "hero_mixed") return null
  const canonical = type === "mosaic_spice" ? MOSAIC_SPICE_PRESET : HERO_MIXED_PRESET
  if (count == null) return canonical

  const n = Math.max(1, Math.min(MIXED_PRESET_MAX, Math.floor(count)))
  const designCount = type === "mosaic_spice" ? MOSAIC_DESIGN_COUNT : HERO_DESIGN_COUNT
  if (n === designCount) return canonical
  return buildMixedPreset(type, n)
}

export function isMixedLayout(type: ProductGridLayoutType | undefined): boolean {
  return type === "mosaic_spice" || type === "hero_mixed"
}

// How many product slots a layout shows. Mixed layouts are capped at their
// preset slot count; uniform layouts show everything (null = no cap).
export function layoutSlotCount(type: ProductGridLayoutType | undefined, count?: number): number | null {
  const preset = getMixedPreset(type, count)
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
