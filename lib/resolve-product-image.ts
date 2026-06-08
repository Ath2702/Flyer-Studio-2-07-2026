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

export function resolveProductImage(product?: Product | null, productState?: ProductImageState) {
  const productName = product?.name?.trim() || "grocery product"
  const bankImage = findProductImageMatch(productName)?.image_url

  return (
    usable(productState?.custom_image_url) ??
    usable(productState?.override?.custom_image_url) ??
    usable(productState?.image_url) ??
    usable(productState?.override?.image_url) ??
    usable(product?.image_url) ??
    usable(bankImage) ??
    getProductImageUrl(productName)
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
