import { describe, expect, it } from "vitest"

import {
  canPlaceLayout,
  cellToLayout,
  createGridMetrics,
  createUniformLayouts,
  findLayoutAtPoint,
  findOverlappingLayout,
  fitCellWithoutOverlap,
  layoutToCell,
} from "@/lib/grid-layout"
import { getQuickGridLayout } from "@/lib/grid-layouts"

describe("fitCellWithoutOverlap (stable grid-edit resize)", () => {
  const metrics = createGridMetrics({ width: 500, height: 300, columns: 5, rows: 3, gap: 10 })
  const ids = Array.from({ length: 15 }, (_, index) => `p${index}`)

  it("clamps growth in a packed grid so it never overlaps a neighbour", () => {
    const layouts = createUniformLayouts(ids, metrics)
    // p0 at col0/row0 tries to grow 2 wide, but p1 occupies col1/row0.
    const fitted = fitCellWithoutOverlap(layouts, "p0", { col: 0, row: 0, col_span: 2, row_span: 1 }, metrics)
    expect(fitted).toEqual({ col: 0, row: 0, col_span: 1, row_span: 1 })
    // And the result is collision-free.
    expect(canPlaceLayout(layouts, "p0", cellToLayout(metrics, fitted))).toBe(true)
  })

  it("grows into genuinely free space", () => {
    const layouts = createUniformLayouts(ids, metrics)
    delete layouts.p1 // free up col1/row0
    const fitted = fitCellWithoutOverlap(layouts, "p0", { col: 0, row: 0, col_span: 2, row_span: 1 }, metrics)
    expect(fitted).toEqual({ col: 0, row: 0, col_span: 2, row_span: 1 })
  })

  it("shrinks height first when only a wider-but-shorter span fits", () => {
    const layouts = createUniformLayouts(ids, metrics)
    delete layouts.p1 // col1/row0 free, but row1 (p5,p6) still occupied
    const fitted = fitCellWithoutOverlap(layouts, "p0", { col: 0, row: 0, col_span: 2, row_span: 2 }, metrics)
    expect(fitted).toEqual({ col: 0, row: 0, col_span: 2, row_span: 1 })
  })

  it("does not mutate the other cards' layouts", () => {
    const layouts = createUniformLayouts(ids, metrics)
    const before = JSON.stringify(layouts)
    fitCellWithoutOverlap(layouts, "p0", { col: 0, row: 0, col_span: 3, row_span: 2 }, metrics)
    expect(JSON.stringify(layouts)).toBe(before)
  })

  it("chooses the largest safe rectangle instead of the first wide-but-short fit", () => {
    const openMetrics = createGridMetrics({ width: 500, height: 400, columns: 5, rows: 4, gap: 10 })
    const layouts = {
      p0: cellToLayout(openMetrics, { col: 0, row: 0, col_span: 1, row_span: 1 }),
      blocker: cellToLayout(openMetrics, { col: 2, row: 1, col_span: 1, row_span: 1 }),
    }

    const fitted = fitCellWithoutOverlap(layouts, "p0", { col: 0, row: 0, col_span: 3, row_span: 3 }, openMetrics)

    expect(fitted).toEqual({ col: 0, row: 0, col_span: 2, row_span: 3 })
    expect(canPlaceLayout(layouts, "p0", cellToLayout(openMetrics, fitted))).toBe(true)
  })

  it("clamps requested cells at the grid boundary before returning the fitted rect", () => {
    const fitted = fitCellWithoutOverlap({}, "p0", { col: 4, row: 2, col_span: 3, row_span: 2 }, metrics)

    expect(fitted).toEqual({ col: 2, row: 1, col_span: 3, row_span: 2 })
    expect(cellToLayout(metrics, fitted)).toMatchObject({ col: 2, row: 1, col_span: 3, row_span: 2 })
  })

  it("keeps a dense 5x3 grid stable when a middle card tries to resize into neighbours", () => {
    const layouts = createUniformLayouts(ids, metrics)
    const beforeUnrelated = {
      p1: layouts.p1,
      p6: layouts.p6,
      p7: layouts.p7,
      p11: layouts.p11,
    }

    const fitted = fitCellWithoutOverlap(layouts, "p6", { col: 1, row: 1, col_span: 3, row_span: 2 }, metrics)

    expect(fitted).toEqual({ col: 1, row: 1, col_span: 1, row_span: 1 })
    expect({ p1: layouts.p1, p6: layouts.p6, p7: layouts.p7, p11: layouts.p11 }).toEqual(beforeUnrelated)
    expect(canPlaceLayout(layouts, "p6", cellToLayout(metrics, fitted))).toBe(true)
  })

  it("keeps a Banner Breaker quick layout stable when a card tries to resize into occupied space", () => {
    const layout = getQuickGridLayout("banner-breaker", 15)
    const bannerMetrics = createGridMetrics({ width: 500, height: 300, columns: layout.columns, rows: layout.rows, gap: 10 })
    const layouts = Object.fromEntries(layout.cells.map((cell) => [
      `p${cell.slot_index}`,
      cellToLayout(bannerMetrics, {
        col: Math.round(cell.x * layout.columns),
        row: Math.round(cell.y * layout.rows),
        col_span: Math.round(cell.w * layout.columns),
        row_span: Math.round(cell.h * layout.rows),
      }),
    ]))
    const beforeUnrelated = JSON.stringify(Object.fromEntries(Object.entries(layouts).filter(([id]) => id !== "p5")))

    const fitted = fitCellWithoutOverlap(layouts, "p5", { col: layouts.p5.col, row: layouts.p5.row, col_span: 3, row_span: 2 }, bannerMetrics)

    expect(canPlaceLayout(layouts, "p5", cellToLayout(bannerMetrics, fitted))).toBe(true)
    expect(JSON.stringify(Object.fromEntries(Object.entries(layouts).filter(([id]) => id !== "p5")))).toBe(beforeUnrelated)
    expect(fitted.col_span * fitted.row_span).toBeLessThan(6)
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
