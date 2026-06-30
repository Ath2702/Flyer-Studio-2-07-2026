import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ProductRow } from "@/components/inventory/ProductRow"
import type { Product } from "@/lib/types"

const saveLocalImageMock = vi.hoisted(() => vi.fn<() => Promise<string | null>>(async () => "data:image/png;base64,custom"))
const toastMocks = vi.hoisted(() => ({
  error: vi.fn(),
  success: vi.fn(),
  info: vi.fn(),
}))

vi.mock("@/lib/image-storage", () => ({
  saveLocalImage: saveLocalImageMock,
}))

vi.mock("sonner", () => ({
  toast: toastMocks,
}))

const product: Product = {
  id: "prod-1",
  name: "Fresh Tomato",
  sku: "SKU-1",
  category: "Vegetables",
  regular_price: 60,
  sale_price: 45,
  unit: "1 kg",
  image_url: "https://example.test/tomato.png",
  image_source: "bank",
}

describe("ProductRow", () => {
  beforeEach(() => {
    saveLocalImageMock.mockReset()
    saveLocalImageMock.mockResolvedValue("data:image/png;base64,custom")
    toastMocks.error.mockClear()
    toastMocks.success.mockClear()
    toastMocks.info.mockClear()
  })

  it("shows the Remove background action in the visible row controls", () => {
    render(
      <table>
        <tbody>
          <ProductRow product={product} onChange={vi.fn()} onDelete={vi.fn()} onSwapImage={vi.fn()} />
        </tbody>
      </table>
    )

    const button = screen.getByRole("button", { name: "Remove background" })
    expect(button).toBeVisible()
    expect(button).toBeEnabled()
  })

  it("does not attach an image when processing returns null", async () => {
    saveLocalImageMock.mockResolvedValueOnce(null)
    const onChange = vi.fn()
    render(
      <table>
        <tbody>
          <ProductRow product={product} onChange={onChange} onDelete={vi.fn()} onSwapImage={vi.fn()} />
        </tbody>
      </table>
    )

    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File(["huge"], "huge.png", { type: "image/png" })] } })

    await waitFor(() => {
      expect(toastMocks.error).toHaveBeenCalledWith("Could not process this image. Try a smaller file or a different format.")
    })
    expect(onChange).not.toHaveBeenCalled()
  })
})
