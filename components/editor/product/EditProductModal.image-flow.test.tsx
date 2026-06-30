import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { EditProductModal } from "@/components/editor/product/EditProductModal"
import { makeDefaultProductState } from "@/lib/flyer"
import { saveLocalImage } from "@/lib/image-storage"
import type { FlyerZones, Product, ProductState } from "@/lib/types"

type MockPick = {
  id: string
  display_name: string
  image_url: string
  thumb_url?: string | null
  price: number | null
  mrp: number | null
}

vi.mock("@/components/product-lookup/ProductLookupDialog", () => ({
  ProductLookupDialog: ({ open, onPick }: { open: boolean; onPick?: (pick: MockPick) => void }) =>
    open ? (
      <div>
        <button
          type="button"
          data-testid="mock-pick-tata-tea"
          onClick={() =>
            onPick?.({
              id: "tata-tea-gold",
              display_name: "Tata Tea Gold",
              image_url: "tata-tea-image",
              thumb_url: "tata-tea-thumb",
              price: 45,
              mrp: 55,
            })
          }
        >
          Pick Tata Tea
        </button>
        <button
          type="button"
          data-testid="mock-pick-unpriced-tea"
          onClick={() =>
            onPick?.({
              id: "unpriced-tea",
              display_name: "Unpriced Tea",
              image_url: "unpriced-tea-image",
              thumb_url: null,
              price: null,
              mrp: null,
            })
          }
        >
          Pick Unpriced Tea
        </button>
      </div>
    ) : null,
}))

vi.mock("@/lib/image-storage", async () => {
  const actual = await vi.importActual<typeof import("@/lib/image-storage")>("@/lib/image-storage")
  return {
    ...actual,
    saveLocalImage: vi.fn(),
  }
})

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
    vi.mocked(saveLocalImage).mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("opens a small upload dialog for image-only replacement instead of the system bank", () => {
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

    fireEvent.click(screen.getByRole("button", { name: "Upload Image" }))

    expect(screen.getByText("Upload product image")).toBeInTheDocument()
    expect(screen.getByText("Choose image from computer")).toBeInTheDocument()
    expect(screen.getByText("Paste screenshot here")).toBeInTheDocument()
    expect(screen.queryByTestId("mock-pick-tata-tea")).toBeNull()
  })

  it("uploads an image-only replacement without changing product details", async () => {
    const onChange = vi.fn()
    vi.mocked(saveLocalImage).mockResolvedValue("uploaded-product-image")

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

    fireEvent.click(screen.getByRole("button", { name: "Upload Image" }))
    const file = new File(["image"], "butter.png", { type: "image/png" })
    fireEvent.change(screen.getByTestId("product-image-upload-input"), { target: { files: [file] } })

    await screen.findByText("Upload Image")

    const nextState = onChange.mock.calls[0]?.[0] as ProductState
    expect(saveLocalImage).toHaveBeenCalledWith(file, "editor-upload")
    expect(nextState.custom_image_url).toBe("uploaded-product-image")
    expect(nextState.image_url).toBeUndefined()
    expect(nextState.image_bank_id).toBeUndefined()
    expect(nextState.override).toEqual(expect.objectContaining({ custom_image_url: "uploaded-product-image" }))
    expect(nextState.override.name).toBeUndefined()
    expect(nextState.override.sale_price).toBeUndefined()
    expect(nextState.override.regular_price).toBeUndefined()
  })

  it("replaces product name, prices, image, and image-bank id together", async () => {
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

    fireEvent.click(screen.getByRole("button", { name: "Replace Product" }))
    fireEvent.click(await screen.findByTestId("mock-pick-tata-tea"))

    expect(screen.getByLabelText("Product Name")).toHaveValue("Tata Tea Gold")
    expect(screen.getByLabelText("Sale Price - price customer pays")).toHaveValue(45)
    expect(screen.getByLabelText("MRP - original printed/regular price")).toHaveValue(55)

    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    const nextState = onChange.mock.calls.at(-1)?.[0] as ProductState
    expect(nextState.image_bank_id).toBe("tata-tea-gold")
    expect(nextState.custom_image_url).toBe("tata-tea-image")
    expect(nextState.override).toEqual(expect.objectContaining({
      custom_image_url: "tata-tea-image",
      name: "Tata Tea Gold",
      sale_price: 45,
      regular_price: 55,
    }))
  })

  it("preserves typed prices when a replacement lookup result has no price data", async () => {
    const onChange = vi.fn()
    const baseState = makeDefaultProductState(product.id, 0)

    render(
      <EditProductModal
        open
        product={product}
        state={{
          ...baseState,
          override: {
            ...baseState.override,
            sale_price: 88,
            regular_price: 101,
          },
        }}
        productGrid={productGrid}
        pricingSettings={undefined}
        language="en"
        onOpenChange={() => undefined}
        onChange={onChange}
        onRemove={() => undefined}
      />
    )

    fireEvent.click(screen.getByRole("button", { name: "Replace Product" }))
    fireEvent.click(await screen.findByTestId("mock-pick-unpriced-tea"))
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    const nextState = onChange.mock.calls.at(-1)?.[0] as ProductState
    expect(nextState.image_bank_id).toBe("unpriced-tea")
    expect(nextState.override).toEqual(expect.objectContaining({
      custom_image_url: "unpriced-tea-image",
      name: "Unpriced Tea",
      sale_price: 88,
      regular_price: 101,
    }))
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

  it("color-codes the image action buttons with yellow and green outlines", () => {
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

    expect(screen.getByRole("button", { name: "Upload Image" })).toHaveClass("border-[#EAB308]")
    expect(screen.getByRole("button", { name: "Replace Product" })).toHaveClass("border-[#22C55E]")
  })

  it("shows Remove Background with a red outline for the default inventory image", () => {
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

    expect(screen.getByRole("button", { name: "Remove Background" })).toHaveClass("border-[#ED1648]")
  })

  it("shows green loading progress text while removing a background", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      blob: () => Promise.resolve(new Blob(["image"], { type: "image/png" })),
    }))
    vi.mocked(saveLocalImage).mockReturnValue(new Promise(() => undefined))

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

    fireEvent.click(screen.getByRole("button", { name: "Remove Background" }))

    expect(await screen.findByText("Removing Background (0%)...")).toHaveClass("text-[#22C55E]")
  })

  it("keeps image swap actions focused and shows image position controls open by default", () => {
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

    expect(screen.getByRole("button", { name: "Upload Image" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Replace Product" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Change Image" })).toBeNull()
    expect(screen.queryByText(/advanced/i)).toBeNull()
    expect(screen.getByText("Edit Image Position")).toBeInTheDocument()
    expect(screen.getByText("Image X offset")).toBeInTheDocument()
    expect(screen.getByText("Image Y offset")).toBeInTheDocument()
  })

  it("persists image scale slider changes when saving the modal", () => {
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

    const slider = screen.getByRole("slider", { name: "Image Scale" })
    fireEvent.keyDown(slider, { key: "ArrowRight" })
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }))

    const nextState = onChange.mock.calls.at(-1)?.[0] as ProductState
    expect(nextState.image_scale).not.toBe(100)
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
