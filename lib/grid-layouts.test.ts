import { describe, expect, it } from "vitest"

import {
  QUICK_GRID_LAYOUTS,
  getCardSizeKind,
  getQuickGridLayout,
  normalizeQuickLayoutToGridZone,
  validateGridLayout,
  type QuickGridLayoutId,
} from "@/lib/grid-layouts"

const SLOT_COUNTS = [1, 4, 6, 8, 10, 12, 15]

function cellArea(cell: { w: number; h: number }) {
  return cell.w * cell.h
}

function occupiedArea(cells: Array<{ w: number; h: number }>) {
  return cells.reduce((total, cell) => total + cellArea(cell), 0)
}

function verticalRange(cells: Array<{ y: number; h: number }>) {
  return {
    top: Math.min(...cells.map((cell) => cell.y)),
    bottom: Math.max(...cells.map((cell) => cell.y + cell.h)),
  }
}

describe("quick grid layout generation", () => {
  it("returns valid normalized cells for every quick layout and supported slot count", () => {
    for (const layout of QUICK_GRID_LAYOUTS) {
      for (const slotCount of SLOT_COUNTS) {
        const result = getQuickGridLayout(layout.id, slotCount)
        const validation = validateGridLayout(result)

        expect(validation.errors, `${layout.id} ${slotCount}`).toEqual([])
        expect(validation.valid, `${layout.id} ${slotCount}`).toBe(true)
        expect(result.mode).toBe(layout.id === "uniform-grid" ? "uniform" : "quick_layout")
        expect(result.layout_id).toBe(layout.id)
        expect(result.cells).toHaveLength(slotCount)
        expect(result.cells.map((cell) => cell.slot_index)).toEqual(Array.from({ length: slotCount }, (_, index) => index))
      }
    }
  })

  it("uniform grid returns equal cell sizes for 15 slots", () => {
    const result = getQuickGridLayout("uniform-grid", 15)
    const areas = new Set(result.cells.map((cell) => cellArea(cell).toFixed(6)))

    expect(result.columns).toBe(5)
    expect(result.rows).toBe(3)
    expect(areas.size).toBe(1)
  })

  it("normalizes every quick layout to fill the ProductGridZone height", () => {
    for (const layout of QUICK_GRID_LAYOUTS) {
      for (const slotCount of SLOT_COUNTS) {
        const result = getQuickGridLayout(layout.id, slotCount)
        const range = verticalRange(result.cells)

        expect(range.top, `${layout.id} ${slotCount} top`).toBeLessThanOrEqual(0.001)
        expect(range.bottom, `${layout.id} ${slotCount} bottom`).toBeGreaterThanOrEqual(0.95)
        expect(range.bottom, `${layout.id} ${slotCount} bounds`).toBeLessThanOrEqual(1.0001)
      }
    }
  })

  it("packs every 10, 12, and 15-product quick layout so the product grid is visually filled", () => {
    for (const layout of QUICK_GRID_LAYOUTS) {
      for (const slotCount of [10, 12, 15]) {
        const result = getQuickGridLayout(layout.id, slotCount)
        const range = verticalRange(result.cells)

        expect(result.cells, `${layout.id} ${slotCount}`).toHaveLength(slotCount)
        expect(range.bottom, `${layout.id} ${slotCount} bottom`).toBeGreaterThanOrEqual(0.96)
        expect(occupiedArea(result.cells), `${layout.id} ${slotCount} occupied area`).toBeGreaterThanOrEqual(0.98)
      }
    }
  })

  it("keeps the requested quick layouts in-bounds and non-overlapping at 15 products", () => {
    const requested: QuickGridLayoutId[] = [
      "uniform-grid",
      "railroad",
      "hero-top-left",
      "twin-peaks",
      "banner-breaker",
      "mosaic",
      "center-stage",
    ]
    const EPS = 0.005
    for (const id of requested) {
      const cells = getQuickGridLayout(id, 15).cells
      // No negative positions and nothing overflowing the [0,1] grid bounds.
      for (const cell of cells) {
        expect(cell.x, `${id} x>=0`).toBeGreaterThanOrEqual(-EPS)
        expect(cell.y, `${id} y>=0`).toBeGreaterThanOrEqual(-EPS)
        expect(cell.x + cell.w, `${id} x+w<=1`).toBeLessThanOrEqual(1 + EPS)
        expect(cell.y + cell.h, `${id} y+h<=1`).toBeLessThanOrEqual(1 + EPS)
        expect(cell.w, `${id} w>0`).toBeGreaterThan(0)
        expect(cell.h, `${id} h>0`).toBeGreaterThan(0)
      }
      // No two product cards overlap (shared edges within EPS are fine).
      for (let i = 0; i < cells.length; i += 1) {
        for (let j = i + 1; j < cells.length; j += 1) {
          const a = cells[i]
          const b = cells[j]
          const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
          const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
          expect(overlapX > EPS && overlapY > EPS, `${id} slots ${a.slot_index} & ${b.slot_index} overlap`).toBe(false)
        }
      }
    }
  })

  it("can normalize older saved quick layouts that only occupy the upper rows", () => {
    const staleLayout = {
      mode: "quick_layout" as const,
      layout_id: "hero-top-left" as const,
      columns: 6,
      rows: 4,
      updated_at: "2026-06-13T00:00:00.000Z",
      cells: [
        { slot_index: 0, x: 0, y: 0, w: 2 / 6, h: 2 / 4 },
        { slot_index: 1, x: 2 / 6, y: 0, w: 1 / 6, h: 1 / 4 },
        { slot_index: 2, x: 3 / 6, y: 0, w: 1 / 6, h: 1 / 4 },
        { slot_index: 3, x: 4 / 6, y: 0, w: 1 / 6, h: 1 / 4 },
        { slot_index: 4, x: 5 / 6, y: 0, w: 1 / 6, h: 1 / 4 },
        { slot_index: 5, x: 2 / 6, y: 1 / 4, w: 1 / 6, h: 1 / 4 },
        { slot_index: 6, x: 3 / 6, y: 1 / 4, w: 1 / 6, h: 1 / 4 },
        { slot_index: 7, x: 4 / 6, y: 1 / 4, w: 1 / 6, h: 1 / 4 },
        { slot_index: 8, x: 5 / 6, y: 1 / 4, w: 1 / 6, h: 1 / 4 },
        { slot_index: 9, x: 0, y: 2 / 4, w: 1 / 6, h: 1 / 4 },
        { slot_index: 10, x: 1 / 6, y: 2 / 4, w: 1 / 6, h: 1 / 4 },
        { slot_index: 11, x: 2 / 6, y: 2 / 4, w: 1 / 6, h: 1 / 4 },
        { slot_index: 12, x: 3 / 6, y: 2 / 4, w: 1 / 6, h: 1 / 4 },
        { slot_index: 13, x: 4 / 6, y: 2 / 4, w: 1 / 6, h: 1 / 4 },
        { slot_index: 14, x: 5 / 6, y: 2 / 4, w: 1 / 6, h: 1 / 4 },
      ],
    }

    const normalized = normalizeQuickLayoutToGridZone(staleLayout, 15)
    const range = verticalRange(normalized.cells)

    expect(range.top).toBe(0)
    expect(range.bottom).toBeCloseTo(1)
    expect(validateGridLayout(normalized).valid).toBe(true)
    expect(normalized.cells[0].h).toBeCloseTo(2 / 3)
  })

  it("repacks old sparse saved quick layouts instead of preserving visible holes", () => {
    const sparseRailroadLayout = {
      mode: "quick_layout" as const,
      layout_id: "railroad" as const,
      columns: 6,
      rows: 4,
      updated_at: "2026-06-13T00:00:00.000Z",
      cells: [
        { slot_index: 0, x: 0, y: 0, w: 1 / 6, h: 2 / 4 },
        { slot_index: 1, x: 5 / 6, y: 0, w: 1 / 6, h: 2 / 4 },
        ...Array.from({ length: 13 }, (_, index) => ({
          slot_index: index + 2,
          x: ((index % 4) + 1) / 6,
          y: Math.floor(index / 4) / 4,
          w: 1 / 6,
          h: 1 / 4,
        })),
      ],
    }

    const normalized = normalizeQuickLayoutToGridZone(sparseRailroadLayout, 15)

    expect(validateGridLayout(normalized).valid).toBe(true)
    expect(normalized.cells).toHaveLength(15)
    expect(occupiedArea(normalized.cells)).toBeGreaterThanOrEqual(0.98)
    expect(verticalRange(normalized.cells).bottom).toBeGreaterThanOrEqual(0.96)
  })

  it("hero top-left makes slot 0 larger than normal cells", () => {
    const result = getQuickGridLayout("hero-top-left", 15)
    const hero = result.cells[0]
    const normal = result.cells[1]

    expect(hero.x).toBe(0)
    expect(hero.y).toBe(0)
    expect(cellArea(hero)).toBeGreaterThan(cellArea(normal) * 2.5)
    expect(getCardSizeKind(hero)).toBe("large")
  })

  it("center stage has one large center-ish cell", () => {
    const result = getQuickGridLayout("center-stage", 15)
    const hero = result.cells[0]
    const centerX = hero.x + hero.w / 2
    const centerY = hero.y + hero.h / 2

    expect(centerX).toBeGreaterThan(0.35)
    expect(centerX).toBeLessThan(0.65)
    expect(centerY).toBeGreaterThan(0.35)
    expect(centerY).toBeLessThan(0.75)
    expect(getCardSizeKind(hero)).toBe("large")
  })

  it("twin peaks has two large feature cells", () => {
    const result = getQuickGridLayout("twin-peaks", 15)

    expect(getCardSizeKind(result.cells[0])).toBe("large")
    expect(getCardSizeKind(result.cells[1])).toBe("large")
    expect(result.cells[0].x).toBeLessThan(result.cells[1].x)
  })

  it("classifies tall railroad side cells as tall instead of large so badges stay compact", () => {
    const result = getQuickGridLayout("railroad", 15)

    expect(getCardSizeKind(result.cells[0])).toBe("tall")
    expect(getCardSizeKind(result.cells[1])).toBe("tall")
  })

  it("keeps magazine zigzag lower-left cells readable at 13 products", () => {
    const result = getQuickGridLayout("magazine-zigzag", 13)
    const lowerLeftCells = result.cells.filter((cell) => cell.x < 0.66 && cell.y >= 0.5)

    expect(validateGridLayout(result).valid).toBe(true)
    expect(lowerLeftCells.length).toBeLessThanOrEqual(4)
    expect(Math.min(...lowerLeftCells.map((cell) => cell.h))).toBeGreaterThanOrEqual(0.24)
  })

  it("unknown or broken layout ids fall back safely to uniform grid", () => {
    const result = getQuickGridLayout("not-a-layout" as QuickGridLayoutId, 6)

    expect(result.layout_id).toBe("uniform-grid")
    expect(result.mode).toBe("uniform")
    expect(validateGridLayout(result).valid).toBe(true)
  })

  it("does not crash when a flyer has no product slots", () => {
    const result = getQuickGridLayout("hero-top-left", 0)

    expect(result.layout_id).toBe("hero-top-left")
    expect(result.mode).toBe("quick_layout")
    expect(result.cells).toEqual([])
  })
})
