import type { FlyerGridLayout, GridLayoutCell } from "@/lib/types"

function basketColumnsForCount(productCount: number) {
  if (productCount <= 1) return 1
  if (productCount <= 4) return 2
  if (productCount <= 12) return Math.ceil(productCount / 2)
  return 5
}

function makeBasketCell(slotIndex: number, columns: number, rows: number): GridLayoutCell {
  const column = slotIndex % columns
  const row = Math.floor(slotIndex / columns)
  return {
    slot_index: slotIndex,
    x: column / columns,
    y: row / rows,
    w: 1 / columns,
    h: 1 / rows,
  }
}

export function createBasketGridLayout(productCount: number): FlyerGridLayout {
  const safeCount = Math.max(0, Math.floor(Number.isFinite(productCount) ? productCount : 0))
  const columns = basketColumnsForCount(safeCount)
  const rows = Math.max(1, Math.ceil(Math.max(safeCount, 1) / columns))

  return {
    mode: "uniform",
    layout_id: "uniform-grid",
    columns,
    rows,
    cells: Array.from({ length: safeCount }, (_, index) => makeBasketCell(index, columns, rows)),
    updated_at: new Date().toISOString(),
  }
}
