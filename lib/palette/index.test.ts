import { describe, expect, it } from "vitest"

import { buildPaletteFromPixels, contrastRatio, hexToRgb, hueOf } from "@/lib/palette"

function imagePixels(width: number, height: number, fill: [number, number, number]) {
  const pixels: number[] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      pixels.push(fill[0], fill[1], fill[2], 255)
    }
  }
  return pixels
}

function paintRect(
  pixels: number[],
  width: number,
  x0: number,
  y0: number,
  w: number,
  h: number,
  rgb: [number, number, number]
) {
  for (let y = y0; y < y0 + h; y += 1) {
    for (let x = x0; x < x0 + w; x += 1) {
      const index = (y * width + x) * 4
      pixels[index] = rgb[0]
      pixels[index + 1] = rgb[1]
      pixels[index + 2] = rgb[2]
      pixels[index + 3] = 255
    }
  }
}

function paintBorder(pixels: number[], width: number, height: number, rgb: [number, number, number]) {
  paintRect(pixels, width, 0, 0, width, 1, rgb)
  paintRect(pixels, width, 0, height - 1, width, 1, rgb)
  paintRect(pixels, width, 0, 1, 1, height - 2, rgb)
  paintRect(pixels, width, width - 1, 1, 1, height - 2, rgb)
}

describe("buildPaletteFromPixels", () => {
  it("prefers blue/teal hero background edges over a larger red product label", () => {
    const width = 8
    const height = 8
    const pixels = imagePixels(width, height, [229, 231, 235])
    paintBorder(pixels, width, height, [15, 118, 110])
    paintRect(pixels, width, 1, 2, 6, 5, [185, 28, 28])

    const wrapper = buildPaletteFromPixels(pixels, { width, height, bits: 8 })
    const custom = wrapper.palette_custom

    expect(wrapper.palette_source).toBe("hero-auto")
    expect(custom.heroDominant).toBe("#0F766E")
    expect(custom.gridBackground).not.toBe("#ED1648")
    expect(custom.gridBackground).not.toBe("#B91C1C")
    expect(custom.footerBackground).toMatch(/^#[0-9A-F]{6}$/)
    expect(contrastRatio(custom.footerText, custom.footerBackground)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(custom.dateBadgeText, custom.dateBadgeBackground)).toBeGreaterThanOrEqual(4.5)
  })

  it("grid blends with a blue hero field even when green product packs sit low (the reported bug)", () => {
    // Mimics the "Essential Pick" hero: a blue background field with green product
    // packs occupying the lower-centre. The grid MUST follow the blue field, not the
    // green packs and not a white/grey default.
    const width = 24
    const height = 24
    const pixels = imagePixels(width, height, [30, 58, 138]) // blue field (#1E3A8A)
    // Green product packs low-centre (bottom band + centre — never the top/side edges).
    paintRect(pixels, width, 6, 14, 12, 9, [22, 163, 74]) // green (#16A34A)

    const wrapper = buildPaletteFromPixels(pixels, { width, height, bits: 8 })
    const gridHue = hueOf(hexToRgb(wrapper.palette_custom.gridBackground))
    const gridRgb = hexToRgb(wrapper.palette_custom.gridBackground)

    // Grid is blue (hue ~200-260), NOT green (~90-160), NOT a white/grey wash.
    expect(gridHue).toBeGreaterThanOrEqual(200)
    expect(gridHue).toBeLessThanOrEqual(260)
    expect(gridRgb.b).toBeGreaterThan(gridRgb.g) // blue channel beats green
    // Not a near-white default (which is the wrong look being reported).
    const isNearWhite = gridRgb.r > 220 && gridRgb.g > 220 && gridRgb.b > 220
    expect(isNearWhite).toBe(false)
  })

  it("returns a warm saved palette for brown/gold/orange hero backgrounds", () => {
    const width = 8
    const height = 8
    const pixels = imagePixels(width, height, [254, 243, 199])
    paintBorder(pixels, width, height, [146, 64, 14])
    paintRect(pixels, width, 1, 2, 4, 5, [251, 140, 0])
    paintRect(pixels, width, 5, 2, 2, 5, [250, 204, 21])

    const wrapper = buildPaletteFromPixels(pixels, { width, height, bits: 8 })
    const hue = hueOf(hexToRgb(wrapper.palette_custom.heroDominant))

    expect(hue).toBeGreaterThanOrEqual(20)
    expect(hue).toBeLessThanOrEqual(75)
    expect(wrapper.palette_custom.gridBackground).not.toBe("#ED1648")
    expect(wrapper.palette_custom.footerAccent).toMatch(/^#[0-9A-F]{6}$/)
  })
})
