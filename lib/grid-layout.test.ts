import { describe, expect, it } from "vitest"

import {
  canPlaceLayout,
  cellToLayout,
  createGridMetrics,
  createUniformLayouts,
  findLayoutAtPoint,
  findOverlappingLayout,
  layoutToCell,
} from "@/lib/grid-layout"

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
