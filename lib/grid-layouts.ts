import type { FlyerGridLayout, GridLayoutCell, ProductCardSize, QuickGridLayoutId } from "@/lib/types"

export type { FlyerGridLayout, GridLayoutCell, QuickGridLayoutId }

export const DEFAULT_QUICK_GRID_LAYOUT_ID = "uniform-grid" satisfies QuickGridLayoutId

export const QUICK_GRID_LAYOUTS: Array<{ id: QuickGridLayoutId; label: string; description: string }> = [
  { id: "uniform-grid", label: "Uniform Grid", description: "Best for clean 15-product flyers" },
  { id: "hero-top-left", label: "Hero Top-Left", description: "Highlight one main product" },
  { id: "center-stage", label: "Center Stage", description: "Feature one product in the middle" },
  { id: "twin-peaks", label: "Twin Peaks", description: "Highlight two products" },
  { id: "banner-breaker", label: "Banner Breaker", description: "Adds a strong horizontal feature" },
  { id: "mosaic", label: "Mosaic", description: "Magazine-style mixed sizes" },
  { id: "footer-feature", label: "Footer Feature", description: "Feature product near bottom" },
  { id: "magazine-zigzag", label: "Magazine Zigzag", description: "Dynamic zigzag arrangement" },
  { id: "checkerboard", label: "Checkerboard", description: "Balanced alternating layout" },
  { id: "railroad", label: "Railroad", description: "Strong column layout" },
]

type LayoutSpec = {
  slot_index: number
  col: number
  row: number
  col_span: number
  row_span: number
}

const VALID_LAYOUT_IDS = new Set(QUICK_GRID_LAYOUTS.map((layout) => layout.id))

export function isQuickGridLayoutId(layoutId: string | null | undefined): layoutId is QuickGridLayoutId {
  return Boolean(layoutId && VALID_LAYOUT_IDS.has(layoutId as QuickGridLayoutId))
}

function uniformColumns(slotCount: number) {
  if (slotCount <= 1) return 1
  if (slotCount <= 4) return 2
  if (slotCount <= 6) return 3
  if (slotCount <= 8) return 4
  if (slotCount <= 12) return 4
  return 5
}

function makeCell(slotIndex: number, x: number, y: number, w: number, h: number): GridLayoutCell {
  return normalizeCell({ slot_index: slotIndex, x, y, w, h })
}

function makeRowCells(slotIndices: number[], y: number, h: number, x = 0, w = 1): GridLayoutCell[] {
  if (!slotIndices.length) return []
  const cellWidth = w / slotIndices.length
  return slotIndices.map((slotIndex, index) => makeCell(slotIndex, x + cellWidth * index, y, cellWidth, h))
}

function makeBalancedUniformCells(slotCount: number): { columns: number; rows: number; cells: GridLayoutCell[] } {
  const columns = uniformColumns(slotCount)
  const rows = Math.max(1, Math.ceil(slotCount / columns))
  const cells: GridLayoutCell[] = []

  for (let row = 0; row < rows; row += 1) {
    const start = row * columns
    const rowSlots = Array.from({ length: Math.min(columns, slotCount - start) }, (_, index) => start + index)
    cells.push(...makeRowCells(rowSlots, row / rows, 1 / rows))
  }

  return { columns, rows, cells }
}

function cellsFromUnitSpecs(columns: number, rows: number, specs: LayoutSpec[]) {
  return specs.map((spec) => makeCell(spec.slot_index, spec.col / columns, spec.row / rows, spec.col_span / columns, spec.row_span / rows))
}

function packedFifteenCells(layoutId: QuickGridLayoutId): { columns: number; rows: number; cells: GridLayoutCell[] } {
  switch (layoutId) {
    case "uniform-grid":
      return makeBalancedUniformCells(15)
    case "hero-top-left":
      return {
        columns: 6,
        rows: 3,
        cells: cellsFromUnitSpecs(6, 3, [
          { slot_index: 0, col: 0, row: 0, col_span: 2, row_span: 2 },
          ...Array.from({ length: 4 }, (_, index) => ({ slot_index: index + 1, col: index + 2, row: 0, col_span: 1, row_span: 1 })),
          ...Array.from({ length: 4 }, (_, index) => ({ slot_index: index + 5, col: index + 2, row: 1, col_span: 1, row_span: 1 })),
          ...Array.from({ length: 6 }, (_, index) => ({ slot_index: index + 9, col: index, row: 2, col_span: 1, row_span: 1 })),
        ]),
      }
    case "center-stage":
      return {
        columns: 6,
        rows: 3,
        cells: cellsFromUnitSpecs(6, 3, [
          { slot_index: 0, col: 2, row: 1, col_span: 2, row_span: 2 },
          ...Array.from({ length: 6 }, (_, index) => ({ slot_index: index + 1, col: index, row: 0, col_span: 1, row_span: 1 })),
          { slot_index: 7, col: 0, row: 1, col_span: 1, row_span: 1 },
          { slot_index: 8, col: 1, row: 1, col_span: 1, row_span: 1 },
          { slot_index: 9, col: 4, row: 1, col_span: 1, row_span: 1 },
          { slot_index: 10, col: 5, row: 1, col_span: 1, row_span: 1 },
          { slot_index: 11, col: 0, row: 2, col_span: 1, row_span: 1 },
          { slot_index: 12, col: 1, row: 2, col_span: 1, row_span: 1 },
          { slot_index: 13, col: 4, row: 2, col_span: 1, row_span: 1 },
          { slot_index: 14, col: 5, row: 2, col_span: 1, row_span: 1 },
        ]),
      }
    case "twin-peaks":
      return {
        columns: 7,
        rows: 3,
        cells: cellsFromUnitSpecs(7, 3, [
          { slot_index: 0, col: 0, row: 0, col_span: 2, row_span: 2 },
          { slot_index: 1, col: 5, row: 0, col_span: 2, row_span: 2 },
          ...Array.from({ length: 3 }, (_, index) => ({ slot_index: index + 2, col: index + 2, row: 0, col_span: 1, row_span: 1 })),
          ...Array.from({ length: 3 }, (_, index) => ({ slot_index: index + 5, col: index + 2, row: 1, col_span: 1, row_span: 1 })),
          ...Array.from({ length: 7 }, (_, index) => ({ slot_index: index + 8, col: index, row: 2, col_span: 1, row_span: 1 })),
        ]),
      }
    case "banner-breaker":
      return {
        columns: 5,
        rows: 4,
        cells: [
          ...makeRowCells([1, 2, 3, 4, 5], 0, 0.25),
          ...makeRowCells([6, 7, 8, 9, 10], 0.25, 0.25),
          ...makeRowCells([11, 12, 13, 14], 0.5, 0.25),
          makeCell(0, 0, 0.75, 1, 0.25),
        ],
      }
    case "mosaic":
      return {
        columns: 6,
        rows: 4,
        cells: [
          makeCell(0, 0, 0, 1 / 3, 0.5),
          ...makeRowCells([1, 2, 3, 4], 0, 0.25, 1 / 3, 2 / 3),
          ...makeRowCells([5, 6, 7, 8], 0.25, 0.25, 1 / 3, 2 / 3),
          ...makeRowCells([9, 10, 11], 0.5, 0.25),
          ...makeRowCells([12, 13, 14], 0.75, 0.25),
        ],
      }
    case "footer-feature":
      return {
        columns: 5,
        rows: 4,
        cells: [
          ...makeRowCells([1, 2, 3, 4], 0, 0.25),
          ...makeRowCells([5, 6, 7, 8], 0.25, 0.25),
          ...makeRowCells([9, 10, 11, 12], 0.5, 0.25),
          makeCell(13, 0, 0.75, 0.2, 0.25),
          makeCell(0, 0.2, 0.75, 0.6, 0.25),
          makeCell(14, 0.8, 0.75, 0.2, 0.25),
        ],
      }
    case "magazine-zigzag":
      return {
        columns: 7,
        rows: 3,
        cells: cellsFromUnitSpecs(7, 3, [
          { slot_index: 0, col: 0, row: 0, col_span: 2, row_span: 2 },
          { slot_index: 1, col: 5, row: 1, col_span: 2, row_span: 2 },
          ...Array.from({ length: 5 }, (_, index) => ({ slot_index: index + 2, col: index + 2, row: 0, col_span: 1, row_span: 1 })),
          ...Array.from({ length: 3 }, (_, index) => ({ slot_index: index + 7, col: index + 2, row: 1, col_span: 1, row_span: 1 })),
          ...Array.from({ length: 5 }, (_, index) => ({ slot_index: index + 10, col: index, row: 2, col_span: 1, row_span: 1 })),
        ]),
      }
    case "checkerboard":
      return {
        columns: 6,
        rows: 3,
        cells: cellsFromUnitSpecs(6, 3, [
          { slot_index: 0, col: 0, row: 0, col_span: 2, row_span: 1 },
          { slot_index: 1, col: 2, row: 1, col_span: 2, row_span: 1 },
          { slot_index: 2, col: 4, row: 2, col_span: 2, row_span: 1 },
          ...Array.from({ length: 4 }, (_, index) => ({ slot_index: index + 3, col: index + 2, row: 0, col_span: 1, row_span: 1 })),
          { slot_index: 7, col: 0, row: 1, col_span: 1, row_span: 1 },
          { slot_index: 8, col: 1, row: 1, col_span: 1, row_span: 1 },
          { slot_index: 9, col: 4, row: 1, col_span: 1, row_span: 1 },
          { slot_index: 10, col: 5, row: 1, col_span: 1, row_span: 1 },
          ...Array.from({ length: 4 }, (_, index) => ({ slot_index: index + 11, col: index, row: 2, col_span: 1, row_span: 1 })),
        ]),
      }
    case "railroad":
      return {
        columns: 7,
        rows: 3,
        cells: [
          makeCell(0, 0, 0, 0.18, 1),
          makeCell(1, 0.82, 0, 0.18, 1),
          ...makeRowCells([2, 3, 4, 5, 6], 0, 1 / 3, 0.18, 0.64),
          ...makeRowCells([7, 8, 9, 10], 1 / 3, 1 / 3, 0.18, 0.64),
          ...makeRowCells([11, 12, 13, 14], 2 / 3, 1 / 3, 0.18, 0.64),
        ],
      }
  }
}

// Pack N cells into a region of unit-space (x..x+w, y..y+h), with `cols` columns.
// Rows auto-derive from N/cols. Returns slot indices `start..start+N-1`.
function packGridIntoRegion(
  start: number,
  count: number,
  region: { x: number; y: number; w: number; h: number },
  cols: number
): GridLayoutCell[] {
  if (count <= 0) return []
  const columns = Math.max(1, cols)
  const rows = Math.max(1, Math.ceil(count / columns))
  const cellW = region.w / columns
  const cellH = region.h / rows
  const cells: GridLayoutCell[] = []
  for (let i = 0; i < count; i += 1) {
    const col = i % columns
    const row = Math.floor(i / columns)
    cells.push(makeCell(start + i, region.x + col * cellW, region.y + row * cellH, cellW, cellH))
  }
  return cells
}

// Pack N cells into a region — same row layout as packGridIntoRegion, but the
// final partial row stretches to span the region's full width so there are no
// visible empty gaps. This is what most fill regions actually want.
function packBalanced(
  start: number,
  count: number,
  region: { x: number; y: number; w: number; h: number },
  cols: number
): GridLayoutCell[] {
  if (count <= 0) return []
  const columns = Math.max(1, cols)
  const fullRows = Math.floor(count / columns)
  const remainder = count - fullRows * columns
  const totalRows = fullRows + (remainder > 0 ? 1 : 0)
  if (totalRows === 0) return []
  const rowH = region.h / totalRows
  const cells: GridLayoutCell[] = []
  let slot = start
  for (let r = 0; r < fullRows; r += 1) {
    const cellW = region.w / columns
    for (let c = 0; c < columns; c += 1) {
      cells.push(makeCell(slot, region.x + c * cellW, region.y + r * rowH, cellW, rowH))
      slot += 1
    }
  }
  if (remainder > 0) {
    const cellW = region.w / remainder
    for (let c = 0; c < remainder; c += 1) {
      cells.push(makeCell(slot, region.x + c * cellW, region.y + fullRows * rowH, cellW, rowH))
      slot += 1
    }
  }
  return cells
}

// Adaptive "hero top-left": one hero cell occupies the top-left ~40%×~50% area;
// remaining cells fill the L-shape (right of hero + bottom strip) in a uniform grid.
function adaptiveHeroTopLeft(slotCount: number) {
  if (slotCount <= 1) return makeBalancedUniformCells(slotCount)
  if (slotCount === 2) {
    return { columns: 2, rows: 1, cells: [makeCell(0, 0, 0, 0.6, 1), makeCell(1, 0.6, 0, 0.4, 1)] }
  }
  if (slotCount === 3) {
    return {
      columns: 2,
      rows: 2,
      cells: [
        makeCell(0, 0, 0, 0.55, 1),
        makeCell(1, 0.55, 0, 0.45, 0.5),
        makeCell(2, 0.55, 0.5, 0.45, 0.5),
      ],
    }
  }
  // Hero spans 2 cols × 2 rows of a (cols × 3) virtual grid. Compute cols so the
  // remaining cells fit: 3*cols - 4 small cells available.
  const rest = slotCount - 1
  const cols = Math.max(3, Math.ceil((rest + 4) / 3))
  const cellW = 1 / cols
  const cellH = 1 / 3
  const cells: GridLayoutCell[] = [makeCell(0, 0, 0, cellW * 2, cellH * 2)]
  // Right of hero, row 0 then row 1
  const rightCols = cols - 2
  cells.push(...packGridIntoRegion(1, Math.min(rest, rightCols), { x: cellW * 2, y: 0, w: 1 - cellW * 2, h: cellH }, rightCols))
  cells.push(
    ...packGridIntoRegion(1 + rightCols, Math.max(0, Math.min(rest - rightCols, rightCols)), { x: cellW * 2, y: cellH, w: 1 - cellW * 2, h: cellH }, rightCols)
  )
  // Bottom row, full width — stretch cells to fill so there are no empty gaps.
  const usedSoFar = Math.min(rest, rightCols * 2)
  const bottomCount = rest - usedSoFar
  if (bottomCount > 0) {
    cells.push(...packGridIntoRegion(1 + usedSoFar, bottomCount, { x: 0, y: cellH * 2, w: 1, h: cellH }, bottomCount))
  }
  return { columns: cols, rows: 3, cells }
}

// Adaptive "center stage": large hero in the center; ring of smaller cells around.
function adaptiveCenterStage(slotCount: number) {
  if (slotCount <= 1) return makeBalancedUniformCells(slotCount)
  if (slotCount <= 4) {
    // Hero center, others stacked beside/below
    return makeBalancedUniformCells(slotCount)
  }
  // For 5+: hero in middle ~33% wide × ~50% tall; ring around in 3 rows
  const rest = slotCount - 1
  const cols = Math.max(4, Math.min(6, Math.ceil((rest + 4) / 3))) // 4..6 cols
  const cellW = 1 / cols
  const heroSpan = 2
  const cells: GridLayoutCell[] = []
  // Top row: cols cells
  const topCount = Math.min(rest, cols)
  cells.push(...packGridIntoRegion(1, topCount, { x: 0, y: 0, w: 1, h: 1 / 3 }, cols))
  // Middle row: cells flanking the hero (cols - heroSpan)
  const sideLeft = Math.floor((cols - heroSpan) / 2)
  const sideRight = cols - heroSpan - sideLeft
  const midCount = Math.min(rest - topCount, sideLeft + sideRight)
  // Hero in middle
  cells.push(makeCell(0, cellW * sideLeft, 1 / 3, cellW * heroSpan, 1 / 3))
  // Left flank
  if (sideLeft > 0) {
    const leftCount = Math.min(midCount, sideLeft)
    cells.push(...packGridIntoRegion(1 + topCount, leftCount, { x: 0, y: 1 / 3, w: cellW * sideLeft, h: 1 / 3 }, sideLeft))
  }
  // Right flank
  if (sideRight > 0) {
    const rightCount = Math.min(midCount - sideLeft, sideRight)
    cells.push(
      ...packGridIntoRegion(1 + topCount + sideLeft, Math.max(0, rightCount), { x: cellW * (sideLeft + heroSpan), y: 1 / 3, w: cellW * sideRight, h: 1 / 3 }, sideRight)
    )
  }
  // Bottom row: remaining — stretch to fill width.
  const placed = topCount + midCount
  const bottomCount = rest - placed
  if (bottomCount > 0) {
    cells.push(...packGridIntoRegion(1 + placed, bottomCount, { x: 0, y: 2 / 3, w: 1, h: 1 / 3 }, bottomCount))
  }
  return { columns: cols, rows: 3, cells }
}

// Adaptive "twin peaks": two heroes top-left + top-right; smaller cells between and below.
function adaptiveTwinPeaks(slotCount: number) {
  if (slotCount <= 2) return makeBalancedUniformCells(slotCount)
  const rest = slotCount - 2
  const cols = Math.max(5, Math.min(7, Math.ceil((rest + 4) / 3)))
  const cellW = 1 / cols
  const cells: GridLayoutCell[] = []
  // Heroes
  cells.push(makeCell(0, 0, 0, cellW * 2, 2 / 3))
  cells.push(makeCell(1, cellW * (cols - 2), 0, cellW * 2, 2 / 3))
  // Middle strip between heroes (cols - 4)
  const middleCols = cols - 4
  if (middleCols > 0) {
    // Two rows, middleCols wide each
    const r0 = Math.min(rest, middleCols)
    cells.push(...packGridIntoRegion(2, r0, { x: cellW * 2, y: 0, w: cellW * middleCols, h: 1 / 3 }, middleCols))
    const r1 = Math.min(rest - r0, middleCols)
    cells.push(...packGridIntoRegion(2 + r0, r1, { x: cellW * 2, y: 1 / 3, w: cellW * middleCols, h: 1 / 3 }, middleCols))
    // Bottom: full width — stretch to fill.
    const placed = r0 + r1
    const bottomCount = rest - placed
    if (bottomCount > 0) {
      cells.push(...packGridIntoRegion(2 + placed, bottomCount, { x: 0, y: 2 / 3, w: 1, h: 1 / 3 }, bottomCount))
    }
  } else {
    // Only bottom row — stretch to fill.
    if (rest > 0) {
      cells.push(...packGridIntoRegion(2, rest, { x: 0, y: 2 / 3, w: 1, h: 1 / 3 }, rest))
    }
  }
  return { columns: cols, rows: 3, cells }
}

// Adaptive "banner breaker": uniform grid up top + one wide banner at bottom.
function adaptiveBannerBreaker(slotCount: number) {
  if (slotCount <= 1) return makeBalancedUniformCells(slotCount)
  const rest = slotCount - 1
  const cols = uniformColumns(rest)
  const rows = Math.max(1, Math.ceil(rest / cols))
  const bannerH = 0.25
  const topH = 1 - bannerH
  const cells: GridLayoutCell[] = []
  // Slot 0 = wide banner across the bottom (pushed first so cells stay in
  // slot_index order after sort).
  cells.push(makeCell(0, 0, topH, 1, bannerH))
  // Top grid: packBalanced stretches the partial last row so 9 cells fill a
  // 4-col region without leaving 3 empty cells in the last row.
  cells.push(...packBalanced(1, rest, { x: 0, y: 0, w: 1, h: topH }, cols))
  return { columns: cols, rows: rows + 1, cells }
}

// Adaptive "mosaic": one tall hero left; smaller cells in mixed-size grid right; uniform bottom strip.
function adaptiveMosaic(slotCount: number) {
  if (slotCount <= 1) return makeBalancedUniformCells(slotCount)
  if (slotCount <= 4) {
    return {
      columns: 2,
      rows: 2,
      cells: [
        makeCell(0, 0, 0, 0.5, 1),
        ...packGridIntoRegion(1, slotCount - 1, { x: 0.5, y: 0, w: 0.5, h: 1 }, 1),
      ],
    }
  }
  // 5+: tall hero (slot 0) on left top half, then 2 rows right of it, then full-width bottom rows
  const rest = slotCount - 1
  const cols = Math.max(4, Math.min(6, Math.ceil((rest + 2) / 3)))
  const heroW = 1 / 3
  const cells: GridLayoutCell[] = [makeCell(0, 0, 0, heroW, 0.5)]
  const rightCols = cols - Math.round(heroW * cols) // cols to the right of hero
  // Right of hero, 2 rows
  const r0 = Math.min(rest, rightCols)
  cells.push(...packGridIntoRegion(1, r0, { x: heroW, y: 0, w: 1 - heroW, h: 0.25 }, rightCols))
  const r1 = Math.min(rest - r0, rightCols)
  cells.push(...packGridIntoRegion(1 + r0, r1, { x: heroW, y: 0.25, w: 1 - heroW, h: 0.25 }, rightCols))
  // Bottom half: 2 rows full-width with remaining cells — stretch each row to fill.
  const placed = r0 + r1
  const bottomTotal = rest - placed
  if (bottomTotal > 0) {
    const half = Math.ceil(bottomTotal / 2)
    if (half > 0) {
      cells.push(...packGridIntoRegion(1 + placed, half, { x: 0, y: 0.5, w: 1, h: 0.25 }, half))
    }
    const remaining = bottomTotal - half
    if (remaining > 0) {
      cells.push(...packGridIntoRegion(1 + placed + half, remaining, { x: 0, y: 0.75, w: 1, h: 0.25 }, remaining))
    }
  } else {
    // No bottom — the hero's bottom half is unused; stretch hero to use full height.
    cells[0] = makeCell(0, 0, 0, heroW, 1)
  }
  return { columns: cols, rows: 4, cells }
}

// Adaptive "footer feature": centered hero at the bottom flanked by two small
// product cells, with a uniform grid filling the top. Visually distinct from
// banner-breaker (which has a single full-width banner at the bottom).
function adaptiveFooterFeature(slotCount: number) {
  if (slotCount <= 3) return makeBalancedUniformCells(slotCount)
  const rest = slotCount - 3 // 3 slots reserved for hero + 2 flanks
  const cols = Math.max(2, uniformColumns(rest))
  const bottomH = 0.28
  const topH = 1 - bottomH
  const flankW = 0.2
  const cells: GridLayoutCell[] = []
  // Slot 0 = centered hero
  cells.push(makeCell(0, flankW, topH, 1 - flankW * 2, bottomH))
  // Slot 1 = left flank
  cells.push(makeCell(1, 0, topH, flankW, bottomH))
  // Slot 2 = right flank
  cells.push(makeCell(2, 1 - flankW, topH, flankW, bottomH))
  // Top grid: slots 3..N-1, stretched to fill via packBalanced
  cells.push(...packBalanced(3, rest, { x: 0, y: 0, w: 1, h: topH }, cols))
  const rows = Math.ceil(rest / cols) + 1
  return { columns: cols, rows, cells }
}

// Adaptive "magazine zigzag": hero top-left + hero mid-right + uniform fillers.
function adaptiveMagazineZigzag(slotCount: number) {
  if (slotCount <= 2) return makeBalancedUniformCells(slotCount)
  const rest = slotCount - 2
  // Use wider late-count zigzags so the bottom-left strip does not wrap into
  // tiny unreadable product cards before the 15-product hand-tuned layout.
  const cols = rest >= 10 ? 7 : rest >= 9 ? 6 : 5
  const cellW = 1 / cols
  const cells: GridLayoutCell[] = []
  // Hero 1: top-left, 2 cols × 2 rows
  cells.push(makeCell(0, 0, 0, cellW * 2, 2 / 3))
  // Hero 2: mid-right, 2 cols × 2 rows (rows 1-2)
  cells.push(makeCell(1, cellW * (cols - 2), 1 / 3, cellW * 2, 2 / 3))
  // Fill: top-right strip (row 0, cols 2..cols-1), middle strip between heroes (row 1, cols 2..cols-3),
  // bottom-left strip (row 2, cols 0..cols-3)
  const topRightCols = cols - 2
  const r0 = Math.min(rest, topRightCols)
  cells.push(...packGridIntoRegion(2, r0, { x: cellW * 2, y: 0, w: cellW * topRightCols, h: 1 / 3 }, topRightCols))
  const middleCols = cols - 4
  if (middleCols > 0) {
    const r1 = Math.min(rest - r0, middleCols)
    cells.push(...packGridIntoRegion(2 + r0, r1, { x: cellW * 2, y: 1 / 3, w: cellW * middleCols, h: 1 / 3 }, middleCols))
    const bottomCols = cols - 2
    const placed = r0 + r1
    const r2 = rest - placed
    if (r2 > 0) {
      // packBalanced stretches the partial last row to fill the bottom-left region.
      cells.push(...packBalanced(2 + placed, r2, { x: 0, y: 2 / 3, w: cellW * bottomCols, h: 1 / 3 }, bottomCols))
    }
  } else {
    const bottomCols = cols - 2
    const placed = r0
    const r2 = rest - placed
    if (r2 > 0) {
      cells.push(...packBalanced(2 + placed, r2, { x: 0, y: 2 / 3, w: cellW * bottomCols, h: 1 / 3 }, bottomCols))
    }
  }
  return { columns: cols, rows: 3, cells }
}

// Adaptive "checkerboard": 3 wide cells stepped diagonally + uniform fill cells.
function adaptiveCheckerboard(slotCount: number) {
  if (slotCount <= 3) return makeBalancedUniformCells(slotCount)
  if (Number.isInteger(slotCount)) {
    const rowH = 1 / 3
    const base = Math.floor(slotCount / 3)
    const extra = slotCount % 3
    const rowCounts = [0, 1, 2].map((row) => base + (row < extra ? 1 : 0))
    const cells: GridLayoutCell[] = []

    let slot = 0
    for (let row = 0; row < 3; row += 1) {
      const count = rowCounts[row]
      if (count <= 0) continue

      const featureIndex = row === 0 ? 0 : row === 1 ? Math.floor(count / 2) : count - 1
      const totalUnits = count + (count > 1 ? 1 : 0)
      let x = 0
      for (let index = 0; index < count; index += 1) {
        const units = count > 1 && index === featureIndex ? 2 : 1
        const w = units / totalUnits
        cells.push(makeCell(slot, x, row * rowH, w, rowH))
        x += w
        slot += 1
      }
    }

    return { columns: Math.max(...rowCounts) + 1, rows: 3, cells }
  }
  // Keep the 3-feature step: features at (0,0), (mid,1), (right,2) each spanning 2 cols.
  const rest = slotCount - 3
  const cols = Math.max(6, Math.min(8, Math.ceil((rest + 2) / 3) + 2))
  const cellW = 1 / cols
  const cells: GridLayoutCell[] = []
  // Feature 0: top-left, 2 cols wide
  cells.push(makeCell(0, 0, 0, cellW * 2, 1 / 3))
  // Feature 1: middle, 2 cols wide
  const midStart = Math.floor((cols - 2) / 2)
  cells.push(makeCell(1, cellW * midStart, 1 / 3, cellW * 2, 1 / 3))
  // Feature 2: top-right at bottom row
  cells.push(makeCell(2, cellW * (cols - 2), 2 / 3, cellW * 2, 1 / 3))
  // Fill top-right (cols 2..cols-1)
  const topRightCount = Math.min(rest, cols - 2)
  cells.push(...packGridIntoRegion(3, topRightCount, { x: cellW * 2, y: 0, w: 1 - cellW * 2, h: 1 / 3 }, cols - 2))
  // Fill middle row (cols 0..midStart-1 and midStart+2..cols-1)
  const midLeft = midStart
  const midRight = cols - (midStart + 2)
  const midCells = midLeft + midRight
  const placedTop = topRightCount
  const midFillCount = Math.min(rest - placedTop, midCells)
  if (midLeft > 0) {
    const c1 = Math.min(midFillCount, midLeft)
    cells.push(...packGridIntoRegion(3 + placedTop, c1, { x: 0, y: 1 / 3, w: cellW * midLeft, h: 1 / 3 }, midLeft))
  }
  if (midRight > 0) {
    const remaining = midFillCount - midLeft
    if (remaining > 0) {
      cells.push(
        ...packGridIntoRegion(3 + placedTop + midLeft, remaining, { x: cellW * (midStart + 2), y: 1 / 3, w: cellW * midRight, h: 1 / 3 }, midRight)
      )
    }
  }
  // Fill bottom row (cols 0..cols-3) — stretch if fewer cells than slots.
  const bottomCells = cols - 2
  const placed = placedTop + midFillCount
  const bottomCount = rest - placed
  if (bottomCount > 0) {
    cells.push(...packGridIntoRegion(3 + placed, bottomCount, { x: 0, y: 2 / 3, w: cellW * bottomCells, h: 1 / 3 }, Math.min(bottomCount, bottomCells)))
  }
  return { columns: cols, rows: 3, cells }
}

// Adaptive "railroad": two tall edge columns + uniform rows in the middle.
function adaptiveRailroad(slotCount: number) {
  if (slotCount <= 2) return makeBalancedUniformCells(slotCount)
  const rest = slotCount - 2
  const cols = Math.max(5, Math.min(7, Math.ceil(rest / 3) + 2))
  const edgeW = 0.18
  const innerW = 1 - edgeW * 2
  const cells: GridLayoutCell[] = []
  // Two tall columns
  cells.push(makeCell(0, 0, 0, edgeW, 1))
  cells.push(makeCell(1, 1 - edgeW, 0, edgeW, 1))
  // Middle: 3 horizontal bands
  const innerCols = cols - 2
  const rowsCount = Math.max(1, Math.ceil(rest / innerCols))
  const rowH = 1 / rowsCount
  let slot = 2
  for (let r = 0; r < rowsCount && slot < slotCount; r += 1) {
    const remaining = slotCount - slot
    const rowCells = Math.min(innerCols, remaining)
    cells.push(...packGridIntoRegion(slot, rowCells, { x: edgeW, y: r * rowH, w: innerW, h: rowH }, rowCells))
    slot += rowCells
  }
  return { columns: cols, rows: rowsCount, cells }
}

function sortCellsBySlot(result: { columns: number; rows: number; cells: GridLayoutCell[] }) {
  return {
    ...result,
    cells: [...result.cells].sort((a, b) => a.slot_index - b.slot_index),
  }
}

function packedSmallLayout(layoutId: QuickGridLayoutId, slotCount: number): { columns: number; rows: number; cells: GridLayoutCell[] } {
  if (slotCount <= 2 || layoutId === "uniform-grid") {
    return makeBalancedUniformCells(slotCount)
  }

  const cells: GridLayoutCell[] = []

  if (slotCount === 3) {
    switch (layoutId) {
      case "hero-top-left":
        cells.push(makeCell(0, 0, 0, 2/3, 1), makeCell(1, 2/3, 0, 1/3, 1/2), makeCell(2, 2/3, 1/2, 1/3, 1/2))
        return { columns: 3, rows: 2, cells }
      case "center-stage":
      case "railroad":
        cells.push(makeCell(0, 0, 0, 1/4, 1), makeCell(1, 1/4, 0, 1/2, 1), makeCell(2, 3/4, 0, 1/4, 1))
        return { columns: 4, rows: 1, cells }
      case "twin-peaks":
        cells.push(makeCell(0, 0, 0, 2/5, 1), makeCell(1, 2/5, 0, 2/5, 1), makeCell(2, 4/5, 0, 1/5, 1))
        return { columns: 5, rows: 1, cells }
      case "banner-breaker":
      case "mosaic":
      case "checkerboard":
        cells.push(makeCell(0, 0, 0, 1, 1/2), makeCell(1, 0, 1/2, 1/2, 1/2), makeCell(2, 1/2, 1/2, 1/2, 1/2))
        return { columns: 2, rows: 2, cells }
      case "footer-feature":
        cells.push(makeCell(0, 0, 0, 1/2, 2/3), makeCell(1, 1/2, 0, 1/2, 2/3), makeCell(2, 0, 2/3, 1, 1/3))
        return { columns: 2, rows: 3, cells }
      case "magazine-zigzag":
        cells.push(makeCell(0, 0, 0, 1/2, 1/2), makeCell(1, 1/2, 0, 1/2, 1), makeCell(2, 0, 1/2, 1/2, 1/2))
        return { columns: 2, rows: 2, cells }
    }
  }

  if (slotCount === 4) {
    switch (layoutId) {
      case "hero-top-left":
      case "magazine-zigzag":
        cells.push(makeCell(0, 0, 0, 2/3, 1), makeCell(1, 2/3, 0, 1/3, 1/3), makeCell(2, 2/3, 1/3, 1/3, 1/3), makeCell(3, 2/3, 2/3, 1/3, 1/3))
        return { columns: 3, rows: 3, cells }
      case "center-stage":
        cells.push(makeCell(0, 1/4, 0, 1/2, 2/3), makeCell(1, 0, 0, 1/4, 2/3), makeCell(2, 3/4, 0, 1/4, 2/3), makeCell(3, 0, 2/3, 1, 1/3))
        return { columns: 4, rows: 3, cells }
      case "twin-peaks":
        cells.push(makeCell(0, 0, 0, 1/2, 2/3), makeCell(1, 1/2, 0, 1/2, 2/3), makeCell(2, 0, 2/3, 1/2, 1/3), makeCell(3, 1/2, 2/3, 1/2, 1/3))
        return { columns: 2, rows: 3, cells }
      case "banner-breaker":
        cells.push(makeCell(0, 0, 0, 1, 1/3), makeCell(1, 0, 1/3, 1, 1/3), makeCell(2, 0, 2/3, 1/2, 1/3), makeCell(3, 1/2, 2/3, 1/2, 1/3))
        return { columns: 2, rows: 3, cells }
      case "mosaic":
      case "checkerboard":
        cells.push(makeCell(0, 0, 0, 2/3, 1/2), makeCell(1, 2/3, 0, 1/3, 1/2), makeCell(2, 0, 1/2, 1/3, 1/2), makeCell(3, 1/3, 1/2, 2/3, 1/2))
        return { columns: 3, rows: 2, cells }
      case "footer-feature":
        cells.push(makeCell(0, 0, 0, 1/3, 2/3), makeCell(1, 1/3, 0, 1/3, 2/3), makeCell(2, 2/3, 0, 1/3, 2/3), makeCell(3, 0, 2/3, 1, 1/3))
        return { columns: 3, rows: 3, cells }
      case "railroad":
        cells.push(makeCell(0, 0, 0, 1/3, 1), makeCell(1, 2/3, 0, 1/3, 1), makeCell(2, 1/3, 0, 1/3, 1/2), makeCell(3, 1/3, 1/2, 1/3, 1/2))
        return { columns: 3, rows: 2, cells }
    }
  }

  if (slotCount === 5) {
    switch (layoutId) {
      case "hero-top-left":
        cells.push(makeCell(0, 0, 0, 2/3, 2/3), makeCell(1, 2/3, 0, 1/3, 1/3), makeCell(2, 2/3, 1/3, 1/3, 1/3), makeCell(3, 0, 2/3, 1/2, 1/3), makeCell(4, 1/2, 2/3, 1/2, 1/3))
        return { columns: 6, rows: 3, cells }
      case "center-stage":
        cells.push(makeCell(0, 1/4, 0, 1/2, 1), makeCell(1, 0, 0, 1/4, 1/2), makeCell(2, 0, 1/2, 1/4, 1/2), makeCell(3, 3/4, 0, 1/4, 1/2), makeCell(4, 3/4, 1/2, 1/4, 1/2))
        return { columns: 4, rows: 2, cells }
      case "twin-peaks":
        cells.push(makeCell(0, 0, 0, 1/2, 1/2), makeCell(1, 1/2, 0, 1/2, 1/2), makeCell(2, 0, 1/2, 1/3, 1/2), makeCell(3, 1/3, 1/2, 1/3, 1/2), makeCell(4, 2/3, 1/2, 1/3, 1/2))
        return { columns: 6, rows: 2, cells }
      case "banner-breaker":
        cells.push(makeCell(0, 0, 0, 1, 1/3), makeCell(1, 0, 1/3, 1/2, 1/3), makeCell(2, 1/2, 1/3, 1/2, 1/3), makeCell(3, 0, 2/3, 1/2, 1/3), makeCell(4, 1/2, 2/3, 1/2, 1/3))
        return { columns: 2, rows: 3, cells }
      case "mosaic":
        cells.push(makeCell(0, 0, 0, 2/3, 1/2), makeCell(1, 2/3, 0, 1/3, 1/2), makeCell(2, 0, 1/2, 1/3, 1/2), makeCell(3, 1/3, 1/2, 1/3, 1/2), makeCell(4, 2/3, 1/2, 1/3, 1/2))
        return { columns: 3, rows: 2, cells }
      case "footer-feature":
        cells.push(makeCell(0, 0, 0, 1/2, 1/3), makeCell(1, 1/2, 0, 1/2, 1/3), makeCell(2, 0, 1/3, 1/2, 1/3), makeCell(3, 1/2, 1/3, 1/2, 1/3), makeCell(4, 0, 2/3, 1, 1/3))
        return { columns: 2, rows: 3, cells }
      case "magazine-zigzag":
        cells.push(makeCell(0, 0, 0, 1/2, 2/3), makeCell(1, 1/2, 0, 1/2, 1/3), makeCell(2, 1/2, 1/3, 1/2, 1/3), makeCell(3, 0, 2/3, 1/2, 1/3), makeCell(4, 1/2, 2/3, 1/2, 1/3))
        return { columns: 2, rows: 3, cells }
      case "checkerboard":
        cells.push(makeCell(0, 0, 0, 2/3, 1/3), makeCell(1, 2/3, 0, 1/3, 1/3), makeCell(2, 0, 1/3, 1/3, 1/3), makeCell(3, 1/3, 1/3, 2/3, 1/3), makeCell(4, 0, 2/3, 1, 1/3))
        return { columns: 3, rows: 3, cells }
      case "railroad":
        cells.push(makeCell(0, 0, 0, 1/4, 1), makeCell(1, 3/4, 0, 1/4, 1), makeCell(2, 1/4, 0, 1/2, 1/3), makeCell(3, 1/4, 1/3, 1/2, 1/3), makeCell(4, 1/4, 2/3, 1/2, 1/3))
        return { columns: 4, rows: 3, cells }
    }
  }

  // slotCount === 6
  switch (layoutId) {
    case "hero-top-left":
      cells.push(makeCell(0, 0, 0, 2/3, 2/3), makeCell(1, 2/3, 0, 1/3, 1/3), makeCell(2, 2/3, 1/3, 1/3, 1/3), makeCell(3, 0, 2/3, 1/3, 1/3), makeCell(4, 1/3, 2/3, 1/3, 1/3), makeCell(5, 2/3, 2/3, 1/3, 1/3))
      return { columns: 3, rows: 3, cells }
    case "center-stage":
      cells.push(makeCell(0, 1/4, 0, 1/2, 2/3), makeCell(1, 0, 0, 1/4, 1/3), makeCell(2, 0, 1/3, 1/4, 1/3), makeCell(3, 3/4, 0, 1/4, 1/3), makeCell(4, 3/4, 1/3, 1/4, 1/3), makeCell(5, 0, 2/3, 1, 1/3))
      return { columns: 4, rows: 3, cells }
    case "twin-peaks":
      cells.push(makeCell(0, 0, 0, 1/2, 1/2), makeCell(1, 1/2, 0, 1/2, 1/2), makeCell(2, 0, 1/2, 1/4, 1/2), makeCell(3, 1/4, 1/2, 1/4, 1/2), makeCell(4, 2/4, 1/2, 1/4, 1/2), makeCell(5, 3/4, 1/2, 1/4, 1/2))
      return { columns: 4, rows: 2, cells }
    case "banner-breaker":
      cells.push(makeCell(0, 0, 0, 1, 1/3), makeCell(1, 0, 1/3, 1/2, 1/3), makeCell(2, 1/2, 1/3, 1/2, 1/3), makeCell(3, 0, 2/3, 1/3, 1/3), makeCell(4, 1/3, 2/3, 1/3, 1/3), makeCell(5, 2/3, 2/3, 1/3, 1/3))
      return { columns: 6, rows: 3, cells }
    case "mosaic":
      cells.push(makeCell(0, 0, 0, 2/3, 1/3), makeCell(1, 2/3, 0, 1/3, 1/3), makeCell(2, 0, 1/3, 1/3, 1/3), makeCell(3, 1/3, 1/3, 2/3, 1/3), makeCell(4, 0, 2/3, 1/2, 1/3), makeCell(5, 1/2, 2/3, 1/2, 1/3))
      return { columns: 6, rows: 3, cells }
    case "footer-feature":
      cells.push(makeCell(0, 0, 0, 1/3, 1/3), makeCell(1, 1/3, 0, 1/3, 1/3), makeCell(2, 2/3, 0, 1/3, 1/3), makeCell(3, 0, 1/3, 1/2, 1/3), makeCell(4, 1/2, 1/3, 1/2, 1/3), makeCell(5, 0, 2/3, 1, 1/3))
      return { columns: 6, rows: 3, cells }
    case "magazine-zigzag":
      cells.push(makeCell(0, 0, 0, 1/3, 1/3), makeCell(1, 1/3, 0, 2/3, 1/3), makeCell(2, 0, 1/3, 2/3, 1/3), makeCell(3, 2/3, 1/3, 1/3, 1/3), makeCell(4, 0, 2/3, 1/3, 1/3), makeCell(5, 1/3, 2/3, 2/3, 1/3))
      return { columns: 3, rows: 3, cells }
    case "checkerboard":
      cells.push(makeCell(0, 0, 0, 2/5, 1/3), makeCell(1, 2/5, 0, 3/5, 1/3), makeCell(2, 0, 1/3, 3/5, 1/3), makeCell(3, 3/5, 1/3, 2/5, 1/3), makeCell(4, 0, 2/3, 2/5, 1/3), makeCell(5, 2/5, 2/3, 3/5, 1/3))
      return { columns: 5, rows: 3, cells }
    case "railroad":
      cells.push(makeCell(0, 0, 0, 1/4, 1/2), makeCell(1, 0, 1/2, 1/4, 1/2), makeCell(2, 3/4, 0, 1/4, 1/2), makeCell(3, 3/4, 1/2, 1/4, 1/2), makeCell(4, 1/4, 0, 1/2, 1/2), makeCell(5, 1/4, 1/2, 1/2, 1/2))
      return { columns: 4, rows: 2, cells }
  }

  return makeBalancedUniformCells(slotCount)
}

function packedLayoutFor(layoutId: QuickGridLayoutId, slotCount: number): { columns: number; rows: number; cells: GridLayoutCell[] } {
  // For 15 products, keep the hand-tuned designs (back-compat with saved flyers).
  if (slotCount === 15) return packedFifteenCells(layoutId)
  if (slotCount >= 3 && slotCount <= 6) return packedSmallLayout(layoutId, slotCount)

  // Fancy layouts don't add value at very small counts — feature cells dominate
  // and there's no room for the supporting grid. Use the uniform grid for these
  // (still adapts to product count via uniformColumns).
  if (slotCount < 7) return makeBalancedUniformCells(slotCount)

  // For 7-14 (and >15), use the adaptive per-layout algorithm so each layout's
  // "shape signature" (hero, banner, twin peaks, etc.) is preserved.
  //
  // The 5 "showcase" layouts (hero-top-left, center-stage, twin-peaks,
  // banner-breaker, mosaic) get hand-tuned adaptive paths that fully tile the
  // area. The 4 less-prominent layouts (footer-feature, magazine-zigzag,
  // checkerboard, railroad) fall back to uniform for non-15 counts because
  // their feature/filler ratio doesn't tile cleanly at small counts. This is
  // the pragmatic launch-day tradeoff — they look like uniform below 15 but
  // they don't leave visible empty gaps.
  let result: { columns: number; rows: number; cells: GridLayoutCell[] }
  switch (layoutId) {
    case "uniform-grid":
      result = makeBalancedUniformCells(slotCount)
      break
    case "hero-top-left":
      result = adaptiveHeroTopLeft(slotCount)
      break
    case "center-stage":
      result = adaptiveCenterStage(slotCount)
      break
    case "twin-peaks":
      result = adaptiveTwinPeaks(slotCount)
      break
    case "banner-breaker":
      result = adaptiveBannerBreaker(slotCount)
      break
    case "mosaic":
      result = adaptiveMosaic(slotCount)
      break
    case "footer-feature":
      result = adaptiveFooterFeature(slotCount)
      break
    case "magazine-zigzag":
      result = adaptiveMagazineZigzag(slotCount)
      break
    case "checkerboard":
      result = adaptiveCheckerboard(slotCount)
      break
    case "railroad":
      result = adaptiveRailroad(slotCount)
      break
    default:
      result = makeBalancedUniformCells(slotCount)
  }
  // Sort cells by slot_index so the cells array index matches slot order.
  return sortCellsBySlot(result)
}

function normalizeCell(cell: GridLayoutCell): GridLayoutCell {
  const x = Math.max(0, Math.min(0.99, cell.x))
  const y = Math.max(0, Math.min(0.99, cell.y))
  const w = Math.max(0.01, Math.min(1 - x, cell.w))
  const h = Math.max(0.01, Math.min(1 - y, cell.h))

  return { ...cell, x, y, w, h }
}

function occupiedArea(cells: GridLayoutCell[]) {
  return cells.reduce((total, cell) => total + cell.w * cell.h, 0)
}

export function normalizeQuickLayoutToGridZone(layout: FlyerGridLayout, slotCount = layout.cells.length): FlyerGridLayout {
  const visibleSlotCount = Math.max(0, Math.floor(Number.isFinite(slotCount) ? slotCount : layout.cells.length))
  const cells = layout.cells
    .filter((cell) => cell.slot_index < visibleSlotCount)
    .map(normalizeCell)
    .sort((a, b) => a.slot_index - b.slot_index)

  if (!cells.length) {
    return { ...layout, cells }
  }

  const minY = Math.min(...cells.map((cell) => cell.y))
  const maxY = Math.max(...cells.map((cell) => cell.y + cell.h))
  const occupiedHeight = maxY - minY

  if (occupiedHeight <= 0) {
    return { ...layout, cells }
  }

  const normalizedCells = cells.map((cell) => normalizeCell({
    ...cell,
    y: (cell.y - minY) / occupiedHeight,
    h: cell.h / occupiedHeight,
  }))

  const bottom = Math.max(...normalizedCells.map((cell) => cell.y + cell.h))
  const layoutId = layout.layout_id
  // Repack BOTH uniform and quick_layout modes when slot count shrinks. Without
  // this, removing products from a 5×3 uniform-grid template leaves the cells
  // anchored at 5×3 with empty `+` slots — which is what users see on
  // production templates after deleting items from a basket.
  const shouldRepack =
    (layout.mode === "quick_layout" || layout.mode === "uniform") &&
    layoutId &&
    isQuickGridLayoutId(layoutId) &&
    (normalizedCells.length < visibleSlotCount || bottom < 0.96 || occupiedArea(normalizedCells) < 0.98)

  if (shouldRepack && layoutId && isQuickGridLayoutId(layoutId)) {
    const packed = packedLayoutFor(layoutId, visibleSlotCount)
    return {
      ...layout,
      columns: packed.columns,
      rows: packed.rows,
      cells: packed.cells,
    }
  }

  return {
    ...layout,
    cells: normalizedCells,
  }
}

export function getQuickGridLayout(layoutId: QuickGridLayoutId, slotCount: number): FlyerGridLayout {
  const safeSlotCount = Math.max(0, Math.floor(Number.isFinite(slotCount) ? slotCount : 0))
  const resolvedId = isQuickGridLayoutId(layoutId) ? layoutId : DEFAULT_QUICK_GRID_LAYOUT_ID
  if (safeSlotCount === 0) {
    return {
      mode: resolvedId === "uniform-grid" ? "uniform" : "quick_layout",
      layout_id: resolvedId,
      columns: 1,
      rows: 1,
      cells: [],
      updated_at: new Date().toISOString(),
    }
  }

  const packed = packedLayoutFor(resolvedId, safeSlotCount)
  const mode = resolvedId === "uniform-grid" ? "uniform" : "quick_layout"

  const layout = normalizeQuickLayoutToGridZone({
    mode,
    layout_id: resolvedId,
    columns: packed.columns,
    rows: packed.rows,
    cells: packed.cells,
    updated_at: new Date().toISOString(),
  }, safeSlotCount)

  return validateGridLayout(layout).valid ? layout : getQuickGridLayout(DEFAULT_QUICK_GRID_LAYOUT_ID, safeSlotCount)
}

function overlapArea(a: GridLayoutCell, b: GridLayoutCell) {
  const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x))
  const y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
  return x * y
}

export function validateGridLayout(layout?: FlyerGridLayout | null): { valid: boolean; errors: string[] } {
  const errors: string[] = []
  if (!layout) return { valid: false, errors: ["Layout is missing."] }
  if (!layout.cells.length) errors.push("Layout must include at least one cell.")

  const seen = new Set<number>()
  for (const cell of layout.cells) {
    if (seen.has(cell.slot_index)) errors.push(`Duplicate slot_index ${cell.slot_index}.`)
    seen.add(cell.slot_index)

    if (!Number.isInteger(cell.slot_index) || cell.slot_index < 0) errors.push(`Invalid slot_index ${cell.slot_index}.`)
    if (![cell.x, cell.y, cell.w, cell.h].every((value) => Number.isFinite(value))) errors.push(`Cell ${cell.slot_index} has non-finite geometry.`)
    if (cell.x < 0 || cell.y < 0 || cell.w <= 0 || cell.h <= 0) errors.push(`Cell ${cell.slot_index} has negative or empty geometry.`)
    if (cell.x + cell.w > 1.0001 || cell.y + cell.h > 1.0001) errors.push(`Cell ${cell.slot_index} extends outside the grid.`)
  }

  for (let i = 0; i < layout.cells.length; i += 1) {
    for (let j = i + 1; j < layout.cells.length; j += 1) {
      const area = overlapArea(layout.cells[i], layout.cells[j])
      if (area > 0.0001) errors.push(`Cells ${layout.cells[i].slot_index} and ${layout.cells[j].slot_index} overlap.`)
    }
  }

  return { valid: errors.length === 0, errors }
}

export function getCardSizeKind(cell: Pick<GridLayoutCell, "w" | "h">): ProductCardSize {
  const ratio = cell.w / cell.h
  const area = cell.w * cell.h
  if (ratio >= 1.6) return "wide"
  if (ratio <= 0.35) return "tall"
  if (area >= 0.12) return "large"
  if (ratio <= 0.65) return "tall"
  if (area <= 0.055) return "small"
  return "medium"
}
