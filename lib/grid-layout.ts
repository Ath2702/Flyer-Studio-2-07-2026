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

/**
 * Largest non-overlapping cell at the requested anchor — shrinks the requested
 * span (width first, then height) until it fits the grid without colliding with
 * any OTHER card. Only the resized card changes; neighbours keep their cells and
 * are never repacked. The card's own cell is always free, so a 1x1 at its anchor
 * is the guaranteed stable fallback.
 */
export function fitCellWithoutOverlap(
  layouts: ProductGridLayoutMap,
  productId: string,
  cell: GridCell,
  metrics: GridMetrics
): Required<GridCell> {
  const requestedCols = clamp(Math.floor(cell.col_span ?? 1), 1, metrics.columns)
  const requestedRows = clamp(Math.floor(cell.row_span ?? 1), 1, metrics.rows)
  let best: Required<GridCell> | null = null
  let bestArea = 0
  let bestDistance = Number.POSITIVE_INFINITY

  for (let colSpan = requestedCols; colSpan >= 1; colSpan -= 1) {
    for (let rowSpan = requestedRows; rowSpan >= 1; rowSpan -= 1) {
      const candidate = cellToLayout(metrics, { col: cell.col, row: cell.row, col_span: colSpan, row_span: rowSpan })
      if (canPlaceLayout(layouts, productId, candidate)) {
        const candidateCell: Required<GridCell> = {
          col: candidate.col,
          row: candidate.row,
          col_span: candidate.col_span,
          row_span: candidate.row_span,
        }
        const area = candidateCell.col_span * candidateCell.row_span
        const distance = Math.abs(requestedCols - candidateCell.col_span) + Math.abs(requestedRows - candidateCell.row_span)
        const isBetter =
          !best ||
          area > bestArea ||
          (area === bestArea && distance < bestDistance) ||
          (area === bestArea && distance === bestDistance && candidateCell.col_span > best.col_span)

        if (isBetter) {
          best = candidateCell
          bestArea = area
          bestDistance = distance
        }
      }
    }
  }

  if (best) return best

  const fallback = cellToLayout(metrics, { col: cell.col, row: cell.row, col_span: 1, row_span: 1 })
  return { col: fallback.col, row: fallback.row, col_span: 1, row_span: 1 }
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
