import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { useState } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ProductNameAutocomplete } from "@/components/baskets/ProductNameAutocomplete"
import { searchImageBank } from "@/lib/image-bank-api"

vi.mock("@/lib/image-bank-api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/image-bank-api")>("@/lib/image-bank-api")
  return {
    ...actual,
    searchImageBank: vi.fn(),
  }
})

function Harness({ onPick }: { onPick: Parameters<typeof ProductNameAutocomplete>[0]["onPick"] }) {
  const [value, setValue] = useState("")
  return <ProductNameAutocomplete value={value} onChange={setValue} onPick={onPick} />
}

describe("ProductNameAutocomplete thumbnails", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(searchImageBank).mockReset()
  })

  it("renders bank thumbnails in the dropdown but fills the basket with the full image_url", async () => {
    const onPick = vi.fn()
    vi.mocked(searchImageBank).mockResolvedValue({
      count: 1,
      results: [
        {
          id: "amul-milk",
          canonical_name: "amul-milk",
          display_name: "Amul Milk",
          brand: "Amul",
          category: "dairy",
          image_url: "/full/am-milk.png",
          thumb_url: "/thumbs/am-milk-a1b2c3d4.webp",
          variants: { price: 42, mrp: 48 },
        },
      ],
    })

    const { container } = render(<Harness onPick={onPick} />)
    fireEvent.change(screen.getByPlaceholderText("Product name"), { target: { value: "amul" } })

    await waitFor(() => expect(screen.getByText("Amul Milk")).toBeInTheDocument())
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/thumbs/am-milk-a1b2c3d4.webp")

    fireEvent.mouseDown(screen.getByText("Amul Milk"))

    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({
      display_name: "Amul Milk",
      image_url: "/full/am-milk.png",
      thumb_url: "/thumbs/am-milk-a1b2c3d4.webp",
    }))
  })

  it("highlights the basket product search input with the yellow search outline", () => {
    render(<Harness onPick={vi.fn()} />)

    expect(screen.getByTestId("basket-product-search-shell")).toHaveClass("border-[#FACC15]")
  })

  it("debounces catalog search until typing pauses for 300ms", async () => {
    vi.useFakeTimers()
    vi.mocked(searchImageBank).mockResolvedValue({ count: 0, results: [] })

    try {
      render(<Harness onPick={vi.fn()} />)
      fireEvent.change(screen.getByPlaceholderText("Product name"), { target: { value: "amul" } })

      await act(async () => {
        vi.advanceTimersByTime(299)
      })
      expect(searchImageBank).not.toHaveBeenCalled()

      await act(async () => {
        vi.advanceTimersByTime(1)
        await Promise.resolve()
      })

      expect(searchImageBank).toHaveBeenCalledWith("amul", expect.any(AbortSignal))
    } finally {
      vi.useRealTimers()
    }
  })
})
