import type { ProductState } from "@/lib/types"

export function visibleSlotProductIds(
  productIds: string[],
  productStatesByProductId: Map<string, ProductState>,
  fallback: () => string[]
): string[] {
  const base = productIds.length ? productIds : fallback()
  return base.filter((id) => {
    const state = productStatesByProductId.get(id)
    return !(state?.removed_from_flyer || state?.hidden)
  })
}
