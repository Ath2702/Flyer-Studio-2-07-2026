import { describe, expect, it } from "vitest"

import { extractColors, extractHeroBackgroundColor, extractHeroBottomColor, extractSwatches } from "@/lib/palette/extract"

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

describe("extractHeroBackgroundColor (the green-grid bug fix)", () => {
  // Reproduces the reported failure: a purple/blue hero FIELD with green product
  // packs sitting low in the image. The old bottom-band sampler averaged the green
  // packs → grid came out green. The background sampler reads the top + side edges
  // (pure field) and must return the purple/blue, never the green.
  function heroWithProducts(bg: [number, number, number], product: [number, number, number]) {
    const width = 20
    const height = 20
    const pixels: number[] = []
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        // Products occupy the centre-bottom block; everything else is the field.
        const isProduct = y >= 12 && x >= 5 && x <= 15
        const [r, g, b] = isProduct ? product : bg
        pixels.push(r, g, b, 255)
      }
    }
    return { pixels, width, height }
  }

  it("returns the hero background field, not a low-sitting product colour", () => {
    const { pixels, width, height } = heroWithProducts([40, 20, 120] /* purple */, [20, 160, 40] /* green pack */)
    const bg = extractHeroBackgroundColor(pixels, { width, height })
    expect(bg).not.toBeNull()
    // Blue channel dominant (purple field), NOT green.
    const [r, g, b] = [parseInt(bg!.slice(1, 3), 16), parseInt(bg!.slice(3, 5), 16), parseInt(bg!.slice(5, 7), 16)]
    expect(b).toBeGreaterThan(g)
    expect(b).toBeGreaterThan(r)
  })

  it("prefers a saturated field over a thin white border", () => {
    // Thin white frame on the outermost ring, saturated blue field just inside.
    const width = 20
    const height = 20
    const pixels: number[] = []
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const isFrame = y === 0 || x === 0 || x === width - 1
        const [r, g, b] = isFrame ? [255, 255, 255] : [30, 40, 160]
        pixels.push(r, g, b, 255)
      }
    }
    const bg = extractHeroBackgroundColor(pixels, { width, height })
    expect(bg).not.toBeNull()
    const b = parseInt(bg!.slice(5, 7), 16)
    expect(b).toBeGreaterThan(120) // picked the blue field, not the white frame
  })

  it("returns null when image geometry is unknown", () => {
    // 2 pixels → sqrt(2) is not an integer → dimensions cannot be inferred.
    expect(extractHeroBackgroundColor([255, 0, 0, 255, 0, 255, 0, 255])).toBeNull()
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
