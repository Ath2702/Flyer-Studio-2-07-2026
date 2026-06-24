import { describe, expect, it } from "vitest"

import {
  canPlaceLayout,
  cellToLayout,
  createGridMetrics,
  createUniformLayouts,
  findLayoutAtPoint,
  findOverlappingLayout,
  layoutToCell,
  reflowSlotsWithPinned,
  type ReflowCell,
} from "@/lib/grid-layout"

function cellsOverlap(a: ReflowCell, b: ReflowCell) {
  const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  return ox > 0.0001 && oy > 0.0001
}

describe("reflowSlotsWithPinned", () => {
  const uniform15 = Array.from({ length: 15 }, (_, slot_index) => ({ slot_index, col_span: 1, row_span: 1 }))

  it("enlarges a pinned card in a packed grid by reflowing neighbours (no overlap, all slots kept)", () => {
    const cells = reflowSlotsWithPinned(uniform15, { slot_index: 0, col: 0, row: 0, col_span: 2, row_span: 1 }, 5, 3)

    expect(cells).toHaveLength(15)
    const pinned = cells.find((cell) => cell.slot_index === 0)!
    expect(pinned.w).toBeCloseTo(2 / 5, 5)

    for (const cell of cells) {
      expect(cell.x).toBeGreaterThanOrEqual(-0.0001)
      expect(cell.y).toBeGreaterThanOrEqual(-0.0001)
      expect(cell.x + cell.w).toBeLessThanOrEqual(1.0001)
      expect(cell.y + cell.h).toBeLessThanOrEqual(1.0001)
    }
    for (let i = 0; i < cells.length; i += 1) {
      for (let j = i + 1; j < cells.length; j += 1) {
        expect(cellsOverlap(cells[i], cells[j]), `slots ${cells[i].slot_index}&${cells[j].slot_index}`).toBe(false)
      }
    }
  })

  it("grows the grid to extra rows when the pinned card needs more room", () => {
    const cells = reflowSlotsWithPinned(uniform15, { slot_index: 0, col: 0, row: 0, col_span: 2, row_span: 1 }, 5, 3)
    const minHeight = Math.min(...cells.map((cell) => cell.h))
    expect(Math.round(1 / minHeight)).toBe(4)
  })

  it("keeps a shrink-or-equal resize within the original rows", () => {
    const cells = reflowSlotsWithPinned(uniform15, { slot_index: 0, col: 0, row: 0, col_span: 1, row_span: 1 }, 5, 3)
    const minHeight = Math.min(...cells.map((cell) => cell.h))
    expect(Math.round(1 / minHeight)).toBe(3)
  })
})

describe("grid layout helpers", () => {
  const metrics = createGridMetrics({ width: 500, height: 300, columns: 5, rows: 3, gap: 10 })

  it("creates a dense row-major 5x3 uniform layout", () => {
    const layouts = createUniformLayouts(["tomato", "potato", "onion", "oil"], metrics)

    expect(layouts.tomato).toMatchObject({ col: 0, row: 0, col_span: 1, row_span: 1 })
    expect(layouts.oil).toMatchObject({ col: 3, row: 0, col_span: 1, row_span: 1 })
    expect(layouts.tomato.x).toBe(0)
    expect(layouts.potato.x).toBeGreaterThan(layouts.tomato.x)
  })

  it("converts dropped pixels to nearest valid grid cell while staying inside bounds", () => {
    expect(layoutToCell({ x: 490, y: 260, w: 200, h: 120 }, metrics)).toEqual({
      col: 3,
      row: 1,
      col_span: 2,
      row_span: 2,
    })
  })

  it("detects the product under a drop point for direct swaps", () => {
    const layouts = createUniformLayouts(["tomato", "potato", "oil"], metrics)
    const oil = layouts.oil

    expect(findLayoutAtPoint(layouts, { x: oil.x + oil.w / 2, y: oil.y + oil.h / 2 })).toBe("oil")
    expect(findOverlappingLayout(layouts, "tomato", oil)).toBe("oil")
  })

  it("prevents overlap when resizing into an occupied cell", () => {
    const tomato = cellToLayout(metrics, { col: 0, row: 0, col_span: 2, row_span: 1 })
    const layouts = {
      tomato,
      potato: cellToLayout(metrics, { col: 1, row: 0, col_span: 1, row_span: 1 }),
      oil: cellToLayout(metrics, { col: 3, row: 0, col_span: 1, row_span: 1 }),
    }

    expect(canPlaceLayout(layouts, "tomato", tomato)).toBe(false)
    expect(canPlaceLayout(layouts, "tomato", cellToLayout(metrics, { col: 0, row: 1, col_span: 2, row_span: 1 }))).toBe(true)
  })
})
