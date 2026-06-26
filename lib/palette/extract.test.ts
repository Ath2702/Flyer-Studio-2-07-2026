import { describe, expect, it } from "vitest"

import { extractColors, extractHeroBottomColor, extractSwatches } from "@/lib/palette/extract"

// Build a flat RGBA array: `counts` maps [r,g,b] -> number of opaque pixels.
function pixelsFrom(blocks: Array<{ rgb: [number, number, number]; count: number }>): number[] {
  const out: number[] = []
  for (const { rgb, count } of blocks) {
    for (let i = 0; i < count; i += 1) out.push(rgb[0], rgb[1], rgb[2], 255)
  }
  return out
}

describe("extractHeroBottomColor", () => {
  it("averages the bottom band of the hero (top rows ignored)", () => {
    // 4x10 image: top 8 rows red, bottom 2 rows (>=85% of 10) pure blue.
    const width = 4
    const height = 10
    const pixels: number[] = []
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const isBottom = y >= Math.floor(height * 0.85)
        const [r, g, b] = isBottom ? [0, 0, 255] : [255, 0, 0]
        pixels.push(r, g, b, 255)
      }
    }
    expect(extractHeroBottomColor(pixels, { width, height })).toBe("#0000FF")
  })

  it("returns null when image geometry is unknown", () => {
    expect(extractHeroBottomColor([255, 0, 0, 255, 0, 255, 0, 255])).toBeNull()
  })
})

describe("extractSwatches", () => {
  it("ranks a dominant vivid colour first", () => {
    const pixels = pixelsFrom([
      { rgb: [22, 101, 52], count: 600 }, // green
      { rgb: [250, 204, 21], count: 200 }, // yellow
      { rgb: [255, 255, 255], count: 200 }, // white (desaturated)
    ])
    const swatches = extractSwatches(pixels, { maxSwatches: 4 })
    expect(swatches[0].hex).toBe("#166534")
  })

  it("is deterministic", () => {
    const pixels = pixelsFrom([
      { rgb: [185, 28, 28], count: 300 },
      { rgb: [14, 165, 233], count: 300 },
    ])
    expect(extractColors(pixels)).toEqual(extractColors(pixels))
  })

  it("ignores transparent pixels and returns [] when all are transparent", () => {
    const transparent = [10, 20, 30, 0, 40, 50, 60, 0]
    expect(extractSwatches(transparent)).toEqual([])
  })

  it("reports population as a share of sampled pixels", () => {
    const pixels = pixelsFrom([
      { rgb: [22, 101, 52], count: 750 },
      { rgb: [255, 255, 255], count: 250 },
    ])
    const top = extractSwatches(pixels)[0]
    expect(top.population).toBeCloseTo(0.75, 2)
  })
})
