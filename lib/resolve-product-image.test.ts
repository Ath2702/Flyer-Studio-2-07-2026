import { describe, expect, it } from "vitest"

import { getDiscountPercent, getSaveAmount } from "@/lib/discount"
import { resolveProductImage } from "@/lib/resolve-product-image"
import { findProductImageMatch } from "@/lib/product-image-match"
import { getProductImageUrl } from "@/lib/sample-images"
import type { Product, ProductState } from "@/lib/types"

const product: Product = {
  id: "prod-fresh-tomato",
  name: "Fresh Tomato",
  regular_price: 60,
  sale_price: 45,
  unit: "1 kg",
  image_url: "inventory-image",
}

describe("resolveProductImage", () => {
  it("uses the shared flyer image priority", () => {
    expect(
      resolveProductImage(product, {
        custom_image_url: "custom-image",
        image_url: "state-image",
        override: {
          custom_image_url: "legacy-custom",
          image_url: "legacy-image",
        },
      })
    ).toBe("custom-image")

    expect(
      resolveProductImage(product, {
        custom_image_url: null,
        image_url: "state-image",
        override: {
          custom_image_url: "legacy-custom",
          image_url: "legacy-image",
        },
      })
    ).toBe("state-image")

    expect(resolveProductImage(product, { custom_image_url: null, image_url: null })).toBe("inventory-image")
    expect(resolveProductImage({ ...product, name: "Tata namak", image_url: null }, { custom_image_url: null, image_url: null })).toBe(findProductImageMatch("Tata namak")?.image_url)
  })

  it("prefers a flyer custom image over flyer, inventory, and generated fallbacks", () => {
    expect(
      resolveProductImage(product, {
        custom_image_url: "custom-image",
        image_url: "flyer-image",
      })
    ).toBe("custom-image")
  })

  it("uses flyer image overrides before the latest inventory image", () => {
    expect(resolveProductImage(product, { image_url: "flyer-image" })).toBe("flyer-image")
  })

  it("uses the latest inventory image when no flyer override exists", () => {
    expect(resolveProductImage(product, { custom_image_url: null, image_url: null })).toBe("inventory-image")
  })

  it("generates a stable fallback when neither flyer nor inventory has an image", () => {
    const resolved = resolveProductImage({ ...product, image_url: null }, null)

    expect(resolved).toBe(getProductImageUrl(product.name))
  })

  it("uses image-bank matches before generated fallback images", () => {
    const resolved = resolveProductImage({ ...product, name: "Tata namak", image_url: null }, null)

    expect(resolved).toBe(findProductImageMatch("Tata namak")?.image_url)
    expect(resolved).not.toBe(getProductImageUrl("Tata namak"))
  })

  it("is safe when product and product state are undefined", () => {
    expect(resolveProductImage(undefined, undefined)).toBe(getProductImageUrl("grocery product"))
  })
})

describe("normalize product image state", () => {
  it("writes selected and uploaded images to flyer-specific custom_image_url", async () => {
    const { applyProductImageOverride } = await import("@/lib/normalize-product-state")
    const state = {
      productId: product.id,
      positionIndex: 0,
      override: {},
    } as ProductState

    const next = applyProductImageOverride(state, "selected-image")

    expect(next.custom_image_url).toBe("selected-image")
    expect(next.image_url).toBeUndefined()
    expect(next.override.custom_image_url).toBe("selected-image")
    expect(next.override.image_url).toBeUndefined()
  })

  it("removes flyer-specific image overrides when resetting to inventory image", async () => {
    const { resetProductImageOverride } = await import("@/lib/normalize-product-state")
    const state = {
      productId: product.id,
      positionIndex: 0,
      custom_image_url: "custom-image",
      image_url: "state-image",
      override: {
        custom_image_url: "legacy-custom",
        image_url: "legacy-image",
      },
    } as ProductState

    const next = resetProductImageOverride(state)

    expect(next.custom_image_url).toBeNull()
    expect(next.image_url).toBeNull()
    expect(next.override.custom_image_url).toBeUndefined()
    expect(next.override.image_url).toBeUndefined()
  })
})

describe("discount amount helpers", () => {
  it("returns rounded discount percent and save amount only when MRP is above sale", () => {
    expect(getDiscountPercent(60, 45)).toBe(25)
    expect(getSaveAmount(60, 45)).toBe(15)
    expect(getDiscountPercent(45, 45)).toBe(0)
    expect(getSaveAmount(null, 45)).toBe(0)
  })
})
