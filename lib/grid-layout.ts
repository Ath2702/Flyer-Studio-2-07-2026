export interface GridMetricsInput {
  width: number
  height: number
  columns: number
  rows: number
  gap: number
}

export interface GridMetrics extends GridMetricsInput {
  cellWidth: number
  cellHeight: number
}

export interface GridCell {
  col: number
  row: number
  col_span?: number
  row_span?: number
}

export interface ProductGridLayout {
  x: number
  y: number
  w: number
  h: number
  col: number
  row: number
  col_span: number
  row_span: number
}

export type ProductGridLayoutMap = Record<string, ProductGridLayout>

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

export function createGridMetrics({ width, height, columns, rows, gap }: GridMetricsInput): GridMetrics {
  const safeColumns = Math.max(1, Math.floor(columns))
  const safeRows = Math.max(1, Math.floor(rows))
  const safeGap = Math.max(0, gap)
  const safeWidth = Math.max(1, width)
  const safeHeight = Math.max(1, height)

  return {
    width: safeWidth,
    height: safeHeight,
    columns: safeColumns,
    rows: safeRows,
    gap: safeGap,
    cellWidth: Math.max(1, (safeWidth - safeGap * (safeColumns - 1)) / safeColumns),
    cellHeight: Math.max(1, (safeHeight - safeGap * (safeRows - 1)) / safeRows),
  }
}

export function cellToLayout(metrics: GridMetrics, cell: GridCell): ProductGridLayout {
  const colSpan = clamp(cell.col_span ?? 1, 1, metrics.columns)
  const rowSpan = clamp(cell.row_span ?? 1, 1, metrics.rows)
  const col = clamp(cell.col, 0, metrics.columns - colSpan)
  const row = clamp(cell.row, 0, metrics.rows - rowSpan)

  return {
    col,
    row,
    col_span: colSpan,
    row_span: rowSpan,
    x: col * (metrics.cellWidth + metrics.gap),
    y: row * (metrics.cellHeight + metrics.gap),
    w: metrics.cellWidth * colSpan + metrics.gap * (colSpan - 1),
    h: metrics.cellHeight * rowSpan + metrics.gap * (rowSpan - 1),
  }
}

export function layoutToCell(layout: Pick<ProductGridLayout, "x" | "y" | "w" | "h">, metrics: GridMetrics): Required<GridCell> {
  const colSpan = clamp(Math.ceil(Math.max(1, layout.w - metrics.gap) / (metrics.cellWidth + metrics.gap)), 1, metrics.columns)
  const rowSpan = clamp(Math.ceil(Math.max(1, layout.h - metrics.gap) / (metrics.cellHeight + metrics.gap)), 1, metrics.rows)

  return {
    col: clamp(Math.round(layout.x / (metrics.cellWidth + metrics.gap)), 0, metrics.columns - colSpan),
    row: clamp(Math.round(layout.y / (metrics.cellHeight + metrics.gap)), 0, metrics.rows - rowSpan),
    col_span: colSpan,
    row_span: rowSpan,
  }
}

export function normalizeLayout(
  layout: Partial<ProductGridLayout> | null | undefined,
  index: number,
  metrics: GridMetrics
): ProductGridLayout {
  if (layout && typeof layout.col === "number" && typeof layout.row === "number") {
    return cellToLayout(metrics, {
      col: layout.col,
      row: layout.row,
      col_span: layout.col_span ?? 1,
      row_span: layout.row_span ?? 1,
    })
  }

  if (layout && Number.isFinite(layout.x) && Number.isFinite(layout.y) && Number.isFinite(layout.w) && Number.isFinite(layout.h)) {
    return cellToLayout(metrics, layoutToCell(layout as ProductGridLayout, metrics))
  }

  return cellToLayout(metrics, {
    col: index % metrics.columns,
    row: Math.floor(index / metrics.columns),
  })
}

export interface ReflowSpan {
  slot_index: number
  col_span: number
  row_span: number
}

export interface ReflowCell {
  slot_index: number
  x: number
  y: number
  w: number
  h: number
}

/**
 * Repack every slot into a fixed-column grid while keeping one "pinned" slot at
 * its requested cell + size. Other slots flow in order into the first free
 * space, and the grid grows extra rows when needed so a resize never has to be
 * rejected for lack of room. Returns normalized [0,1] cells (no overlap), so a
 * card can be enlarged in a packed grid and its neighbours simply move aside /
 * reflow down instead of snapping back.
 */
export function reflowSlotsWithPinned(
  slots: ReflowSpan[],
  pinned: { slot_index: number; col: number; row: number; col_span: number; row_span: number },
  columns: number,
  baseRows: number
): ReflowCell[] {
  const cols = Math.max(1, Math.floor(columns))
  const occ: boolean[][] = []
  const ensureRow = (r: number) => {
    while (occ.length <= r) occ.push(new Array(cols).fill(false))
  }
  const isFree = (c: number, r: number, cs: number, rs: number) => {
    if (c < 0 || c + cs > cols) return false
    for (let i = 0; i < rs; i += 1) {
      ensureRow(r + i)
      for (let j = 0; j < cs; j += 1) if (occ[r + i][c + j]) return false
    }
    return true
  }
  const mark = (c: number, r: number, cs: number, rs: number) => {
    for (let i = 0; i < rs; i += 1) {
      ensureRow(r + i)
      for (let j = 0; j < cs; j += 1) occ[r + i][c + j] = true
    }
  }
  const findSpot = (cs: number, rs: number) => {
    for (let r = 0; r < 5000; r += 1) {
      for (let c = 0; c + cs <= cols; c += 1) if (isFree(c, r, cs, rs)) return { c, r }
    }
    return { c: 0, r: occ.length }
  }

  const placed: Record<number, { col: number; row: number; col_span: number; row_span: number }> = {}
  const pcs = clamp(pinned.col_span, 1, cols)
  const prs = Math.max(1, Math.floor(pinned.row_span))
  const pc = clamp(pinned.col, 0, cols - pcs)
  const pr = Math.max(0, Math.floor(pinned.row))
  mark(pc, pr, pcs, prs)
  placed[pinned.slot_index] = { col: pc, row: pr, col_span: pcs, row_span: prs }

  for (const slot of slots) {
    if (slot.slot_index === pinned.slot_index) continue
    const cs = clamp(slot.col_span, 1, cols)
    const rs = Math.max(1, Math.floor(slot.row_span))
    const spot = findSpot(cs, rs)
    mark(spot.c, spot.r, cs, rs)
    placed[slot.slot_index] = { col: spot.c, row: spot.r, col_span: cs, row_span: rs }
  }

  const rows = Math.max(1, baseRows, occ.length)
  return Object.entries(placed)
    .map(([slotIndex, cell]) => ({
      slot_index: Number(slotIndex),
      x: cell.col / cols,
      y: cell.row / rows,
      w: cell.col_span / cols,
      h: cell.row_span / rows,
    }))
    .sort((a, b) => a.slot_index - b.slot_index)
}

export function createUniformLayouts(productIds: string[], metrics: GridMetrics): ProductGridLayoutMap {
  return Object.fromEntries(
    productIds.map((productId, index) => [
      productId,
      cellToLayout(metrics, {
        col: index % metrics.columns,
        row: Math.floor(index / metrics.columns),
      }),
    ])
  )
}

function cellsOverlap(a: ProductGridLayout, b: ProductGridLayout) {
  return (
    a.col < b.col + b.col_span &&
    a.col + a.col_span > b.col &&
    a.row < b.row + b.row_span &&
    a.row + a.row_span > b.row
  )
}

export function canPlaceLayout(layouts: ProductGridLayoutMap, productId: string, candidate: ProductGridLayout) {
  return Object.entries(layouts).every(([otherId, otherLayout]) => otherId === productId || !cellsOverlap(candidate, otherLayout))
}

export function findOverlappingLayout(layouts: ProductGridLayoutMap, productId: string, candidate: ProductGridLayout) {
  return Object.entries(layouts).find(([otherId, otherLayout]) => otherId !== productId && cellsOverlap(candidate, otherLayout))?.[0] ?? null
}

export function findLayoutAtPoint(layouts: ProductGridLayoutMap, point: { x: number; y: number }) {
  return (
    Object.entries(layouts).find(([, layout]) => (
      point.x >= layout.x &&
      point.x <= layout.x + layout.w &&
      point.y >= layout.y &&
      point.y <= layout.y + layout.h
    ))?.[0] ?? null
  )
}
