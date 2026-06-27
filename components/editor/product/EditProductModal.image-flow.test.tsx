import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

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

function mockAnimationFrame() {
  const callbacks: FrameRequestCallback[] = []
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callbacks.push(callback)
    return callbacks.length
  })
  vi.stubGlobal("cancelAnimationFrame", vi.fn())

  return () => {
    const pending = callbacks.splice(0)
    pending.forEach((callback) => callback(0))
  }
}

describe("EditProductModal image flow", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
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

  it("coalesces live card background previews and stores the final color on save", () => {
    const flushAnimationFrame = mockAnimationFrame()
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

    const swatch = screen.getByLabelText("Card background color")
    const previewCard = document.querySelector('[data-product-card="true"]') as HTMLElement

    fireEvent.input(swatch, { target: { value: "#111111" } })
    fireEvent.input(swatch, { target: { value: "#222222" } })
    fireEvent.input(swatch, { target: { value: "#333333" } })

    expect(previewCard).not.toHaveStyle({ background: "#333333" })
    expect(onChange).not.toHaveBeenCalled()

    act(() => {
      flushAnimationFrame()
    })

    const updatedPreviewCard = document.querySelector('[data-product-card="true"]') as HTMLElement
    expect(updatedPreviewCard).toHaveStyle({ background: "#333333" })
    expect(onChange).not.toHaveBeenCalled()

    fireEvent.change(swatch, { target: { value: "#333333" } })
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({
      card_background_color: "#333333",
      card_background_color_override: true,
    }))
  })
})
