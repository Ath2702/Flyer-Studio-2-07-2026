const MIN_PRODUCT_CARD_RADIUS = 8

export function resolveProductCardRadius(cardRadius: number | undefined): number {
  if (typeof cardRadius !== "number" || !Number.isFinite(cardRadius)) {
    return MIN_PRODUCT_CARD_RADIUS
  }

  return Math.max(MIN_PRODUCT_CARD_RADIUS, cardRadius)
}
