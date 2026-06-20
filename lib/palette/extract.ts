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
}

const DEFAULT_BITS = 4
const DEFAULT_MAX = 8
const DEFAULT_ALPHA = 16

interface Bucket {
  count: number
  rSum: number
  gSum: number
  bSum: number
}

// Quantise pixels into colour buckets and return representative swatches ranked
// by a deterministic score that favours frequent, reasonably-saturated colours
// (so a flyer hero's brand colours win over washed-out background pixels).
export function extractSwatches(pixels: ArrayLike<number>, options: ExtractOptions = {}): Swatch[] {
  const bits = Math.min(Math.max(options.bits ?? DEFAULT_BITS, 1), 8)
  const maxSwatches = Math.max(options.maxSwatches ?? DEFAULT_MAX, 1)
  const alphaThreshold = options.alphaThreshold ?? DEFAULT_ALPHA
  const shift = 8 - bits

  const buckets = new Map<number, Bucket>()
  let sampled = 0

  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const a = pixels[i + 3]
    if (a <= alphaThreshold) continue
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
      buckets.set(key, { count: 1, rSum: r, gSum: g, bSum: b })
    }
    sampled += 1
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
      saturation: saturationOf(rgb),
      luminance: relativeLuminance(rgb),
      hue: hueOf(rgb),
    })
  }

  // Deterministic ranking: population weighted up by saturation so vivid brand
  // colours outrank large flat near-grey areas, with hex as a stable tiebreak.
  swatches.sort((a, b) => {
    const scoreA = a.population * (0.35 + 0.65 * a.saturation)
    const scoreB = b.population * (0.35 + 0.65 * b.saturation)
    if (scoreB !== scoreA) return scoreB - scoreA
    return a.hex < b.hex ? -1 : a.hex > b.hex ? 1 : 0
  })

  return swatches.slice(0, maxSwatches)
}

// Convenience: just the hex strings (used for `extracted_colors` in the wrapper).
export function extractColors(pixels: ArrayLike<number>, options: ExtractOptions = {}): string[] {
  return extractSwatches(pixels, options).map((s) => s.hex)
}
