// Deterministic colour extraction from raw RGBA pixels.
// No image decoding here — callers (the Colors panel) read pixels from a
// downsampled <canvas> and post the flat RGBA array to the API route. Given the
// same pixels the output is always identical (no randomness), which keeps the
// engine testable and reproducible.

import { hueOf, rgbToHex, saturationOf, relativeLuminance, type Rgb } from "./contrast"

export interface Swatch {
  hex: string
  rgb: Rgb
  population: number // share of sampled pixels (0..1)
  backgroundPopulation?: number // share of sampled edge/background-zone pixels (0..1)
  saturation: number // 0..1
  luminance: number // 0..1
  hue: number // 0..360
}

export interface ExtractOptions {
  // Number of bits kept per channel when bucketing (3 => 8 levels/channel).
  bits?: number
  // Maximum swatches returned.
  maxSwatches?: number
  // Ignore fully/near transparent pixels.
  alphaThreshold?: number
  // Optional downsampled image dimensions. When present, edge/background zones
  // are tracked so hero backgrounds can outrank small centered product labels.
  width?: number
  height?: number
}

const DEFAULT_BITS = 4
const DEFAULT_MAX = 8
const DEFAULT_ALPHA = 16

interface Bucket {
  count: number
  backgroundCount: number
  rSum: number
  gSum: number
  bSum: number
}

function inferDimensions(pixelCount: number, options: ExtractOptions) {
  const width = Number.isInteger(options.width) && Number(options.width) > 0 ? Number(options.width) : undefined
  const height = Number.isInteger(options.height) && Number(options.height) > 0 ? Number(options.height) : undefined
  if (width && height && width * height <= pixelCount) return { width, height }

  const square = Math.sqrt(pixelCount)
  if (Number.isInteger(square)) return { width: square, height: square }

  return null
}

function isBackgroundZone(index: number, dimensions: { width: number; height: number } | null): boolean {
  if (!dimensions) return false
  const { width, height } = dimensions
  const x = index % width
  const y = Math.floor(index / width)
  return (
    y <= Math.floor(height * 0.14) ||
    x <= Math.floor(width * 0.1) ||
    x >= Math.ceil(width * 0.9) ||
    y >= Math.floor(height * 0.72)
  )
}

// Quantise pixels into colour buckets and return representative swatches ranked
// by a deterministic score that favours frequent, reasonably-saturated colours
// (so a flyer hero's brand colours win over washed-out background pixels).
export function extractSwatches(pixels: ArrayLike<number>, options: ExtractOptions = {}): Swatch[] {
  const bits = Math.min(Math.max(options.bits ?? DEFAULT_BITS, 1), 8)
  const maxSwatches = Math.max(options.maxSwatches ?? DEFAULT_MAX, 1)
  const alphaThreshold = options.alphaThreshold ?? DEFAULT_ALPHA
  const shift = 8 - bits
  const pixelCount = Math.floor(pixels.length / 4)
  const dimensions = inferDimensions(pixelCount, options)

  const buckets = new Map<number, Bucket>()
  let sampled = 0
  let backgroundSampled = 0

  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const a = pixels[i + 3]
    if (a <= alphaThreshold) continue
    const r = pixels[i]
    const g = pixels[i + 1]
    const b = pixels[i + 2]
    const pixelIndex = i / 4
    const backgroundPixel = isBackgroundZone(pixelIndex, dimensions)
    const key = ((r >> shift) << (bits * 2)) | ((g >> shift) << bits) | (b >> shift)
    const bucket = buckets.get(key)
    if (bucket) {
      bucket.count += 1
      if (backgroundPixel) bucket.backgroundCount += 1
      bucket.rSum += r
      bucket.gSum += g
      bucket.bSum += b
    } else {
      buckets.set(key, { count: 1, backgroundCount: backgroundPixel ? 1 : 0, rSum: r, gSum: g, bSum: b })
    }
    sampled += 1
    if (backgroundPixel) backgroundSampled += 1
  }

  if (sampled === 0) return []

  const swatches: Swatch[] = []
  for (const bucket of Array.from(buckets.values())) {
    const rgb: Rgb = {
      r: Math.round(bucket.rSum / bucket.count),
      g: Math.round(bucket.gSum / bucket.count),
      b: Math.round(bucket.bSum / bucket.count),
    }
    swatches.push({
      hex: rgbToHex(rgb),
      rgb,
      population: bucket.count / sampled,
      backgroundPopulation: backgroundSampled > 0 ? bucket.backgroundCount / backgroundSampled : bucket.count / sampled,
      saturation: saturationOf(rgb),
      luminance: relativeLuminance(rgb),
      hue: hueOf(rgb),
    })
  }

  // Deterministic ranking: population weighted up by saturation so vivid brand
  // colours outrank large flat near-grey areas. When geometry is available,
  // edge/background-zone coverage gets extra weight so centered labels do not
  // become the flyer surface colour by accident.
  swatches.sort((a, b) => {
    const scoreA = (a.population * 0.45 + (a.backgroundPopulation ?? a.population) * 0.55) * (0.35 + 0.65 * a.saturation)
    const scoreB = (b.population * 0.45 + (b.backgroundPopulation ?? b.population) * 0.55) * (0.35 + 0.65 * b.saturation)
    if (scoreB !== scoreA) return scoreB - scoreA
    return a.hex < b.hex ? -1 : a.hex > b.hex ? 1 : 0
  })

  return swatches.slice(0, maxSwatches)
}

// Convenience: just the hex strings (used for `extracted_colors` in the wrapper).
export function extractColors(pixels: ArrayLike<number>, options: ExtractOptions = {}): string[] {
  return extractSwatches(pixels, options).map((s) => s.hex)
}

// The hero's true FLAT BACKGROUND colour — the large solid area behind the
// headline that promo heroes use (e.g. the purple/blue field in a detergent or
// atta flyer). Sampled from the top band + left/right margins ONLY, never the
// bottom (products sit low in these heroes, so the bottom band is contaminated
// with pack colours — that is exactly why the old grid came out green instead of
// purple). Uses the DOMINANT quantised bucket, not a naive average, so mixing a
// purple field with a stray green pack can never blend into muddy brown.
//
// A near-grey/near-white winner (a white-bordered hero) is only kept when no
// saturated bucket holds a meaningful share, so a coloured field always wins over
// a thin white frame. Returns null when geometry is unknown or the zone is empty.
export function extractHeroBackgroundColor(pixels: ArrayLike<number>, options: ExtractOptions = {}): string | null {
  const bits = Math.min(Math.max(options.bits ?? DEFAULT_BITS, 1), 8)
  const alphaThreshold = options.alphaThreshold ?? DEFAULT_ALPHA
  const shift = 8 - bits
  const pixelCount = Math.floor(pixels.length / 4)
  const dimensions = inferDimensions(pixelCount, options)
  if (!dimensions) return null

  const { width, height } = dimensions
  const topBand = Math.floor(height * 0.22) // headline sits here on a flat field
  const leftMargin = Math.floor(width * 0.1)
  const rightMargin = Math.ceil(width * 0.9)

  const buckets = new Map<number, Bucket>()
  let sampled = 0

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      // Background zone = top band OR the far left/right margins. Bottom rows are
      // intentionally excluded (product-heavy).
      const inTop = y <= topBand
      const inSide = x <= leftMargin || x >= rightMargin
      if (!inTop && !inSide) continue

      const i = (y * width + x) * 4
      if (i + 3 >= pixels.length) continue
      if (pixels[i + 3] <= alphaThreshold) continue

      const r = pixels[i]
      const g = pixels[i + 1]
      const b = pixels[i + 2]
      const key = ((r >> shift) << (bits * 2)) | ((g >> shift) << bits) | (b >> shift)
      const bucket = buckets.get(key)
      if (bucket) {
        bucket.count += 1
        bucket.rSum += r
        bucket.gSum += g
        bucket.bSum += b
      } else {
        buckets.set(key, { count: 1, backgroundCount: 0, rSum: r, gSum: g, bSum: b })
      }
      sampled += 1
    }
  }

  if (sampled === 0) return null

  const ranked = Array.from(buckets.values())
    .map((bucket) => {
      const rgb: Rgb = {
        r: Math.round(bucket.rSum / bucket.count),
        g: Math.round(bucket.gSum / bucket.count),
        b: Math.round(bucket.bSum / bucket.count),
      }
      return { rgb, count: bucket.count, saturation: saturationOf(rgb) }
    })
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : rgbToHex(b.rgb) < rgbToHex(a.rgb) ? 1 : -1))

  const top = ranked[0]
  // If the most common edge colour is a washed-out grey/white frame, prefer the
  // strongest saturated field that still covers a meaningful share of the edges.
  if (top.saturation < 0.12) {
    const saturated = ranked.find((r) => r.saturation >= 0.2 && r.count >= top.count * 0.35)
    if (saturated) return rgbToHex(saturated.rgb)
  }
  return rgbToHex(top.rgb)
}

// Average colour of the hero's bottom band (the lowest ~15% of rows). Used so the
// grid surface can be tinted to blend/dissolve into the bottom of the hero image
// instead of being an unrelated near-white wash. Needs image geometry; returns
// null when dimensions are unknown or the band is fully transparent.
export function extractHeroBottomColor(pixels: ArrayLike<number>, options: ExtractOptions = {}): string | null {
  const alphaThreshold = options.alphaThreshold ?? DEFAULT_ALPHA
  const pixelCount = Math.floor(pixels.length / 4)
  const dimensions = inferDimensions(pixelCount, options)
  if (!dimensions) return null

  const { width, height } = dimensions
  const startRow = Math.max(0, Math.floor(height * 0.85))
  let rSum = 0
  let gSum = 0
  let bSum = 0
  let n = 0
  for (let y = startRow; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4
      if (i + 3 >= pixels.length) continue
      if (pixels[i + 3] <= alphaThreshold) continue
      rSum += pixels[i]
      gSum += pixels[i + 1]
      bSum += pixels[i + 2]
      n += 1
    }
  }
  if (n === 0) return null
  return rgbToHex({ r: Math.round(rSum / n), g: Math.round(gSum / n), b: Math.round(bSum / n) })
}
