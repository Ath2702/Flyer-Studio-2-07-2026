import type { PaperSize } from "@/lib/types"

// Product-grid spacing scales with paper size so larger sheets read with more
// air between cards (A5 tighter, A4 baseline, A3 roomier, Social ~ A4). The
// gutter is derived from the template/user `cardSpacing` so the "Card spacing"
// slider still applies — paper size only scales it.
const GAP_FACTOR: Record<PaperSize, number> = {
  A5: 0.6,
  A4: 0.75,
  A3: 1,
  Social: 0.75,
}

// Outer padding around the whole product-grid section, in canvas px.
const OUTER_PADDING: Record<PaperSize, number> = {
  A5: 8,
  A4: 12,
  A3: 14,
  Social: 12,
}

const MIN_GUTTER = 2
const MAX_GUTTER = 40

/**
 * Resolve the visible gutter (gap) between product cards, in canvas px.
 * Combines the template/user `cardSpacing` with a paper-size factor.
 */
export function resolveGridGutter(paperSize: PaperSize | undefined, cardSpacing: number | undefined): number {
  const base = typeof cardSpacing === "number" && Number.isFinite(cardSpacing) && cardSpacing > 0 ? cardSpacing : 4
  const factor = GAP_FACTOR[paperSize ?? "A4"] ?? 1
  return Math.round(Math.min(MAX_GUTTER, Math.max(MIN_GUTTER, base * factor)))
}

/** Resolve the outer padding around the product-grid section, in canvas px. */
export function resolveGridOuterPadding(paperSize: PaperSize | undefined): number {
  return OUTER_PADDING[paperSize ?? "A4"] ?? 12
}
