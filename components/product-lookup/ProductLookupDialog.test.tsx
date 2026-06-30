import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ProductLookupDialog } from "@/components/product-lookup/ProductLookupDialog"
import { searchImageBank, type ImageBankRow } from "@/lib/image-bank-api"

vi.mock("@/components/catalog/VirtualGrid", () => ({
  VirtualGrid: <T,>({
    items,
    getKey,
    renderItem,
    onEndReached,
    endContent,
  }: {
    items: T[]
    getKey: (item: T) => string
    renderItem: (item: T, index: number) => ReactNode
    onEndReached?: () => void
    endContent?: ReactNode
  }) => (
    <div data-testid="virtual-grid">
      {items.map((item, index) => (
        <div key={getKey(item)}>{renderItem(item, index)}</div>
      ))}
      <div data-testid="virtual-grid-end" onMouseEnter={() => onEndReached?.()}>
        {endContent}
      </div>
    </div>
  ),
}))

vi.mock("@/lib/image-bank-api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/image-bank-api")>("@/lib/image-bank-api")
  return {
    ...actual,
    fetchImageBankFacets: vi.fn().mockResolvedValue({ categories: ["oil-ghee"], brands: ["Brand"], total: 4 }),
    fetchMyLibraryImageBank: vi.fn().mockResolvedValue({ results: [], count: 0 }),
    searchImageBank: vi.fn(),
  }
})

function row(id: string): ImageBankRow {
  return {
    id,
    canonical_name: id,
    display_name: `Product ${id}`,
    brand: "Brand",
    category: "oil-ghee",
    image_url: `/${id}.png`,
    thumb_url: `/${id}.webp`,
    variants: null,
  }
}

describe("ProductLookupDialog search pagination", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(searchImageBank)
      .mockResolvedValueOnce({ results: [row("one"), row("two")], count: 4 })
      .mockResolvedValueOnce({ results: [row("three"), row("four")], count: 4 })
  })

  it("auto-loads the next page from the result grid instead of rendering a manual load-more button", async () => {
    render(<ProductLookupDialog open onOpenChange={vi.fn()} onPick={vi.fn()} />)

    expect(await screen.findByText("Product one")).toBeInTheDocument()
    expect(screen.getByText("Product two")).toBeInTheDocument()
    expect(screen.queryByTestId("lookup-load-more")).toBeNull()

    fireEvent.mouseEnter(screen.getByTestId("virtual-grid-end"))

    await waitFor(() => {
      expect(searchImageBank).toHaveBeenCalledTimes(2)
      expect(screen.getByText("Product three")).toBeInTheDocument()
      expect(screen.getByText("Product four")).toBeInTheDocument()
    })
    expect(vi.mocked(searchImageBank).mock.calls[1]?.[0]).toMatchObject({ offset: 2 })
  })

  it("highlights the product search input with the yellow search outline", async () => {
    render(<ProductLookupDialog open onOpenChange={vi.fn()} onPick={vi.fn()} />)

    expect(await screen.findByTestId("lookup-product-search-shell")).toHaveClass("border-[#FACC15]")
  })
})
