import { getQuickGridLayout, type GridLayoutCell, type QuickGridLayoutId } from "@/lib/grid-layouts"

type PreviewSpec = {
  col: number
  row: number
  colSpan: number
  rowSpan: number
}

const CHECKERBOARD_PREVIEW_SPECS: PreviewSpec[] = [
  { col: 0, row: 0, colSpan: 2, rowSpan: 1 },
  { col: 2, row: 0, colSpan: 1, rowSpan: 1 },
  { col: 3, row: 0, colSpan: 2, rowSpan: 1 },
  { col: 5, row: 0, colSpan: 1, rowSpan: 1 },
  { col: 0, row: 1, colSpan: 1, rowSpan: 1 },
  { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
  { col: 3, row: 1, colSpan: 1, rowSpan: 1 },
  { col: 4, row: 1, colSpan: 2, rowSpan: 1 },
  { col: 0, row: 2, colSpan: 2, rowSpan: 1 },
  { col: 2, row: 2, colSpan: 1, rowSpan: 1 },
  { col: 3, row: 2, colSpan: 2, rowSpan: 1 },
  { col: 5, row: 2, colSpan: 1, rowSpan: 1 },
  { col: 0, row: 3, colSpan: 1, rowSpan: 1 },
  { col: 1, row: 3, colSpan: 3, rowSpan: 1 },
  { col: 4, row: 3, colSpan: 2, rowSpan: 1 },
]

const RAILROAD_PREVIEW_SPECS: PreviewSpec[] = [
  { col: 0, row: 0, colSpan: 1, rowSpan: 4 },
  { col: 7, row: 0, colSpan: 1, rowSpan: 4 },
  { col: 1, row: 0, colSpan: 3, rowSpan: 1 },
  { col: 4, row: 0, colSpan: 3, rowSpan: 1 },
  { col: 1, row: 1, colSpan: 1, rowSpan: 1 },
  { col: 2, row: 1, colSpan: 1, rowSpan: 1 },
  { col: 3, row: 1, colSpan: 1, rowSpan: 1 },
  { col: 4, row: 1, colSpan: 1, rowSpan: 1 },
  { col: 5, row: 1, colSpan: 1, rowSpan: 1 },
  { col: 6, row: 1, colSpan: 1, rowSpan: 1 },
  { col: 1, row: 2, colSpan: 6, rowSpan: 1 },
  { col: 1, row: 3, colSpan: 2, rowSpan: 1 },
  { col: 3, row: 3, colSpan: 1, rowSpan: 1 },
  { col: 4, row: 3, colSpan: 1, rowSpan: 1 },
  { col: 5, row: 3, colSpan: 2, rowSpan: 1 },
]

function cellsFromPreviewSpecs(specs: PreviewSpec[], columns: number, rows: number, slotCount: number): GridLayoutCell[] {
  return specs.slice(0, slotCount).map((spec, index) => ({
    slot_index: index,
    x: spec.col / columns,
    y: spec.row / rows,
    w: spec.colSpan / columns,
    h: spec.rowSpan / rows,
  }))
}

export function getQuickGridLayoutPreviewCells(layoutId: QuickGridLayoutId, slotCount: number): GridLayoutCell[] {
  const safeSlotCount = Math.max(0, Math.min(15, Math.floor(Number.isFinite(slotCount) ? slotCount : 15)))

  if (layoutId === "checkerboard") {
    return cellsFromPreviewSpecs(CHECKERBOARD_PREVIEW_SPECS, 6, 4, safeSlotCount)
  }

  if (layoutId === "railroad") {
    return cellsFromPreviewSpecs(RAILROAD_PREVIEW_SPECS, 8, 4, safeSlotCount)
  }

  return getQuickGridLayout(layoutId, safeSlotCount).cells
}
