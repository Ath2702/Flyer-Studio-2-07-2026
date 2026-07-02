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
  if (slotCount === 15) return packedFifteenCells(layoutId)
  if (slotCount >= 3 && slotCount <= 6) return packedSmallLayout(layoutId, slotCount)

  // For smaller product counts, prioritize a filled, balanced product zone.
  // Sparse feature patterns are what created the obvious empty cream bands in QA.
  return makeBalancedUniformCells(slotCount)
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
