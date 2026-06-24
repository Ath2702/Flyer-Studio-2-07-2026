import { describe, expect, it } from "vitest"

import { calculateVirtualGridWindow } from "@/lib/virtual-grid"

describe("calculateVirtualGridWindow", () => {
  it("renders only visible rows plus overscan", () => {
    const window = calculateVirtualGridWindow({
      itemCount: 1000,
      columnCount: 5,
      rowHeight: 200,
      viewportHeight: 600,
      scrollTop: 800,
      overscanRows: 1,
    })

    expect(window.startIndex).toBe(15)
    expect(window.endIndex).toBe(40)
    expect(window.paddingTop).toBe(600)
    expect(window.totalHeight).toBe(40000)
  })

  it("keeps the first page stable near the top", () => {
    const window = calculateVirtualGridWindow({
      itemCount: 42,
      columnCount: 4,
      rowHeight: 180,
      viewportHeight: 500,
      scrollTop: 0,
      overscanRows: 2,
    })

    expect(window.startIndex).toBe(0)
    expect(window.endIndex).toBe(20)
    expect(window.paddingTop).toBe(0)
  })
})
