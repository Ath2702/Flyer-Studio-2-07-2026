import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { EditProductModal } from "@/components/editor/product/EditProductModal"
import { makeDefaultProductState } from "@/lib/flyer"
import type { FlyerZones, Product } from "@/lib/types"

vi.mock("@/components/product-lookup/ProductLookupDialog", () => ({
  ProductLookupDialog: () => null,
}))

const product: Product = {
  id: "prod-tata-tea",
  name: "Tata Tea",
  regular_price: 120,
  sale_price: 99,
  unit: "250 g",
  image_url: "inventory-tea-image",
}

const productGrid = {
  columns: 5,
  gridLayoutType: "uniform_5x3",
  productCount: 1,
  cardStyle: "boxed",
  priceBadgeStyle: "standard_retail",
  priceBadgeColor: "#ED1648",
  discountBadgeBg: "#15803D",
  gridBorderColor: "#EAB308",
  priceBadgeSize: 0,
  productAreaBackground: "#FFF8E1",
  cardBackground: "#FFFFFF",
  cardSpacing: 6,
  cardRadius: 4,
  imageScale: 1,
  showProductName: true,
  showMRP: true,
  showDiscount: true,
  productIds: [product.id],
} satisfies FlyerZones["productGrid"]

describe("EditProductModal", () => {
  it("shows Remove Background for the default catalog image", () => {
    render(
      <EditProductModal
        open
        product={product}
        state={makeDefaultProductState(product.id, 0)}
        productGrid={productGrid}
        pricingSettings={undefined}
        language="en"
        onOpenChange={() => undefined}
        onChange={() => undefined}
        onRemove={() => undefined}
      />
    )

    expect(screen.getByRole("button", { name: "Remove Background" })).toBeInTheDocument()
  })
})
