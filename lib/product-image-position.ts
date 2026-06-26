import type { FlyerZones } from "@/lib/types"

export type ProductImagePosition = NonNullable<FlyerZones["productGrid"]["product_image_position"]>

export const DEFAULT_PRODUCT_IMAGE_POSITION: ProductImagePosition = { x: 0, y: 0 }
export const PRODUCT_IMAGE_POSITION_LIMIT = 20
export const PRODUCT_IMAGE_POSITION_MIN = -PRODUCT_IMAGE_POSITION_LIMIT
export const PRODUCT_IMAGE_POSITION_MAX = PRODUCT_IMAGE_POSITION_LIMIT
const PRODUCT_IMAGE_COMBINED_LIMIT = 50

function clampNumber(value: unknown, min: number, max: number, fallback: number) {
  const parsed = Number(value)
  const safe = Number.isFinite(parsed) ? Math.round(parsed) : fallback
  return Math.min(max, Math.max(min, safe))
}

export function clampProductImagePosition(position?: Partial<ProductImagePosition> | null): ProductImagePosition {
  return {
    x: clampNumber(position?.x, PRODUCT_IMAGE_POSITION_MIN, PRODUCT_IMAGE_POSITION_MAX, DEFAULT_PRODUCT_IMAGE_POSITION.x),
    y: clampNumber(position?.y, PRODUCT_IMAGE_POSITION_MIN, PRODUCT_IMAGE_POSITION_MAX, DEFAULT_PRODUCT_IMAGE_POSITION.y),
  }
}

export function combineProductImagePosition(
  globalPosition: Partial<ProductImagePosition> | null | undefined,
  productOffsetX?: number | null,
  productOffsetY?: number | null
): ProductImagePosition {
  const global = clampProductImagePosition(globalPosition)
  return {
    x: clampNumber((productOffsetX ?? 0) + global.x, -PRODUCT_IMAGE_COMBINED_LIMIT, PRODUCT_IMAGE_COMBINED_LIMIT, 0),
    y: clampNumber((productOffsetY ?? 0) + global.y, -PRODUCT_IMAGE_COMBINED_LIMIT, PRODUCT_IMAGE_COMBINED_LIMIT, 0),
  }
}
