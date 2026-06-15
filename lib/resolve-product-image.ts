import { getProductImageUrl } from "@/lib/sample-images"
import { findProductImageMatch } from "@/lib/product-image-match"
import type { Product, ProductState } from "@/lib/types"

type ProductImageState =
  | (Partial<ProductState> & {
      custom_image_url?: string | null
      image_url?: string | null
      override?: ProductState["override"] & {
        custom_image_url?: string | null
      }
    })
  | null
  | undefined

function usable(value?: string | null) {
  return typeof value === "string" && value.trim().length > 0 ? value : null
}

const imageMatchCache = new Map<string, string | null>()
const generatedImageCache = new Map<string, string>()

function cachedBankImage(productName: string) {
  const key = productName.toLowerCase()
  if (imageMatchCache.has(key)) return imageMatchCache.get(key) ?? null

  const imageUrl = findProductImageMatch(productName)?.image_url ?? null
  imageMatchCache.set(key, imageUrl)
  return imageUrl
}

function cachedGeneratedImage(productName: string) {
  const key = productName.toLowerCase()
  const cached = generatedImageCache.get(key)
  if (cached) return cached

  const imageUrl = getProductImageUrl(productName)
  generatedImageCache.set(key, imageUrl)
  return imageUrl
}

export function resolveProductImage(product?: Product | null, productState?: ProductImageState) {
  const productName = product?.name?.trim() || "grocery product"

  return (
    usable(productState?.custom_image_url) ??
    usable(productState?.image_url) ??
    // Backward-compatible bridge for older saved flyers that stored image
    // overrides inside the nested override object.
    usable(productState?.override?.custom_image_url) ??
    usable(productState?.override?.image_url) ??
    usable(product?.image_url) ??
    usable(cachedBankImage(productName)) ??
    cachedGeneratedImage(productName)
  )
}

export function mergeProductWithState(product: Product, productState?: ProductImageState): Product {
  const override = productState?.override

  return {
    ...product,
    name: override?.name ?? product.name,
    sale_price: override?.sale_price ?? product.sale_price,
    regular_price: override?.regular_price ?? product.regular_price,
    unit: override?.unit ?? product.unit,
    image_url: resolveProductImage(product, productState),
  }
}
