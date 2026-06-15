import type { ProductState } from "@/lib/types"

function clean(value?: string | null) {
  return typeof value === "string" && value.trim() ? value.trim() : null
}

export function applyProductImageOverride(state: ProductState, imageUrl: string): ProductState {
  const nextImage = clean(imageUrl)
  if (!nextImage) return state

  const overrideWithoutImageUrl = { ...(state.override ?? {}) }
  delete overrideWithoutImageUrl.image_url

  return {
    ...state,
    custom_image_url: nextImage,
    image_url: undefined,
    override: {
      ...overrideWithoutImageUrl,
      custom_image_url: nextImage,
    },
  }
}

export function resetProductImageOverride(state: ProductState): ProductState {
  const overrideWithoutImage = { ...(state.override ?? {}) }
  delete overrideWithoutImage.custom_image_url
  delete overrideWithoutImage.image_url

  return {
    ...state,
    custom_image_url: null,
    image_url: null,
    override: overrideWithoutImage,
  }
}
