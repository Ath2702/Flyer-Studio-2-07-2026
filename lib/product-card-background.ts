export const DEFAULT_PRODUCT_CARD_BACKGROUND = "#FFFFFF"

type ResolveProductCardBackgroundInput = {
  productOverrideBackground?: string | null
  productOverrideEnabled?: boolean
  globalCardBackground?: string | null
  templateCardBackground?: string | null
  fallback?: string
}

function usableColor(value?: string | null) {
  const color = value?.trim()
  return color ? color : null
}

function sameColor(left?: string | null, right?: string | null) {
  return usableColor(left)?.toLowerCase() === usableColor(right)?.toLowerCase()
}

export function hasExplicitProductCardBackgroundOverride(
  productOverrideBackground?: string | null,
  productOverrideEnabled?: boolean
) {
  const productColor = usableColor(productOverrideBackground)
  if (!productColor) return false
  if (productOverrideEnabled === true) return true
  if (productOverrideEnabled === false) return false

  // Older saved flyer states did not carry an explicit flag. Treat non-default
  // colors as legacy product overrides, while default white keeps inheriting.
  return !sameColor(productColor, DEFAULT_PRODUCT_CARD_BACKGROUND)
}

export function resolveProductCardBackground({
  productOverrideBackground,
  productOverrideEnabled,
  globalCardBackground,
  templateCardBackground,
  fallback = DEFAULT_PRODUCT_CARD_BACKGROUND,
}: ResolveProductCardBackgroundInput = {}) {
  const productColor = usableColor(productOverrideBackground)
  if (hasExplicitProductCardBackgroundOverride(productColor, productOverrideEnabled)) {
    return productColor!
  }

  return usableColor(globalCardBackground) ?? usableColor(templateCardBackground) ?? fallback
}
