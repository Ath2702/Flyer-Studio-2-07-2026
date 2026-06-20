// Deterministic WCAG contrast helpers for the Auto Palette Engine.
// Pure functions, no dependencies — safe to run on both client and server.

export interface Rgb {
  r: number
  g: number
  b: number
}

export function clamp8(value: number): number {
  if (value < 0) return 0
  if (value > 255) return 255
  return Math.round(value)
}

export function normalizeHex(input: string): string {
  let hex = (input ?? "").trim().replace(/^#/, "")
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    hex = hex
      .split("")
      .map((c) => c + c)
      .join("")
  }
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return "#000000"
  return `#${hex.toUpperCase()}`
}

export function hexToRgb(hex: string): Rgb {
  const normalized = normalizeHex(hex).slice(1)
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  }
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const toHex = (v: number) => clamp8(v).toString(16).padStart(2, "0")
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase()
}

// WCAG 2.1 relative luminance (0..1).
export function relativeLuminance(rgb: Rgb): number {
  const channel = (value: number) => {
    const c = value / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b)
}

// WCAG contrast ratio (1..21). Order-independent.
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(hexToRgb(a))
  const lb = relativeLuminance(hexToRgb(b))
  const lighter = Math.max(la, lb)
  const darker = Math.min(la, lb)
  return (lighter + 0.05) / (darker + 0.05)
}

export type ContrastLevel = "AA" | "AAA"

export function minRatioFor(level: ContrastLevel, largeText = false): number {
  if (level === "AAA") return largeText ? 4.5 : 7
  return largeText ? 3 : 4.5
}

export function meetsContrast(fg: string, bg: string, level: ContrastLevel = "AA", largeText = false): boolean {
  return contrastRatio(fg, bg) >= minRatioFor(level, largeText)
}

function mix(color: Rgb, target: Rgb, amount: number): Rgb {
  return {
    r: color.r + (target.r - color.r) * amount,
    g: color.g + (target.g - color.g) * amount,
    b: color.b + (target.b - color.b) * amount,
  }
}

// Deterministically nudge `fg` toward black or white (whichever helps) until it
// meets `minRatio` against `bg`. Returns the original color when already passing
// or when no amount of mixing can reach the target (caller can fall back).
export function ensureContrast(fg: string, bg: string, minRatio = 4.5): string {
  if (contrastRatio(fg, bg) >= minRatio) return normalizeHex(fg)

  const fgRgb = hexToRgb(fg)
  const bgLum = relativeLuminance(hexToRgb(bg))
  // Push away from the background luminance: darken on light bg, lighten on dark bg.
  const target: Rgb = bgLum > 0.5 ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 }

  let best = normalizeHex(fg)
  let bestRatio = contrastRatio(fg, bg)
  for (let step = 1; step <= 20; step += 1) {
    const amount = step / 20
    const candidate = rgbToHex(mix(fgRgb, target, amount))
    const ratio = contrastRatio(candidate, bg)
    if (ratio > bestRatio) {
      bestRatio = ratio
      best = candidate
    }
    if (ratio >= minRatio) return candidate
  }
  // Could not reach the target; return the best attempt so callers still improve.
  return best
}

// HSL saturation + lightness, used by extraction/role-mapping for vividness ranking.
export function saturationOf(rgb: Rgb): number {
  const r = rgb.r / 255
  const g = rgb.g / 255
  const b = rgb.b / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  if (max === min) return 0
  const l = (max + min) / 2
  const d = max - min
  return l > 0.5 ? d / (2 - max - min) : d / (max + min)
}

export function hueOf(rgb: Rgb): number {
  const r = rgb.r / 255
  const g = rgb.g / 255
  const b = rgb.b / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  if (d === 0) return 0
  let h = 0
  if (max === r) h = ((g - b) / d) % 6
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  h *= 60
  return h < 0 ? h + 360 : h
}

export function darken(hex: string, amount: number): string {
  return rgbToHex(mix(hexToRgb(hex), { r: 0, g: 0, b: 0 }, amount))
}

export function lighten(hex: string, amount: number): string {
  return rgbToHex(mix(hexToRgb(hex), { r: 255, g: 255, b: 255 }, amount))
}
