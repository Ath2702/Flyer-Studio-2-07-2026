import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { EditProductModal } from "@/components/editor/product/EditProductModal"
import { makeDefaultProductState } from "@/lib/flyer"
import type { FlyerZones, Product, ProductState } from "@/lib/types"

vi.mock("@/components/product-lookup/ProductLookupDialog", () => ({
  ProductLookupDialog: ({ open, onPick }: { open: boolean; onPick?: (pick: { image_url: string }) => void }) =>
    open ? (
      <button type="button" data-testid="mock-pick-tata-tea" onClick={() => onPick?.({ image_url: "tata-tea-image" })}>
        Pick Tata Tea
      </button>
    ) : null,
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
  cardHeightScale: 1,
  imageScale: 1,
  showProductName: true,
  showMRP: true,
  showDiscount: true,
  productIds: [product.id],
} satisfies FlyerZones["productGrid"]

describe("EditProductModal image flow", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("commits lookup image choices immediately to flyer product state", async () => {
    const onChange = vi.fn()

    render(
      <EditProductModal
        open
        product={product}
        state={makeDefaultProductState(product.id, 0)}
        productGrid={productGrid}
        pricingSettings={undefined}
        language="en"
        onOpenChange={() => undefined}
        onChange={onChange}
        onRemove={() => undefined}
      />
    )

    fireEvent.click(screen.getByRole("button", { name: "Change Image" }))
    fireEvent.click(await screen.findByTestId("mock-pick-tata-tea"))

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        custom_image_url: "tata-tea-image",
        image_url: undefined,
        override: expect.objectContaining({
          custom_image_url: "tata-tea-image",
        }),
      } satisfies Partial<ProductState>)
    )
  })

  it("uses clear ON/OFF switches for product feature toggles", () => {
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

    expect(screen.getByRole("switch", { name: "Use flyer price settings" })).toHaveTextContent("ON")
    expect(screen.getByRole("switch", { name: "Transparent card" })).toHaveTextContent("OFF")
  })
})
