import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { BasketSelector } from "@/components/ai-lab/BasketSelector"
import { writeBasketDraft } from "@/lib/basket-draft"
import type { BasketSummary } from "@/lib/baskets"

const baskets: BasketSummary[] = [
  {
    id: "basket-1",
    store_id: "store-1",
    name: "Weekend staples",
    created_at: "2026-06-13T00:00:00.000Z",
    preview_image_url: null,
    item_count: 3,
    item_image_urls: ["https://example.com/a.png", "https://example.com/b.png"],
  },
]

describe("BasketSelector", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ baskets }),
    }))
  })

  it("renders fetched baskets and calls onSelect", async () => {
    const onSelect = vi.fn()

    render(<BasketSelector selectedBasketId={null} onSelect={onSelect} language="en" />)

    await screen.findByText("Weekend staples")
    fireEvent.click(screen.getByRole("button", { name: /Weekend staples/ }))

    expect(onSelect).toHaveBeenCalledWith(baskets[0])
  })

  it("shows the create-basket link when no baskets exist", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ baskets: [] }),
    } as Response)

    render(<BasketSelector selectedBasketId={null} onSelect={vi.fn()} language="en" />)

    await waitFor(() => expect(screen.getByRole("link", { name: /Create one first/ })).toHaveAttribute("href", "/baskets"))
  })

  it("falls back to a locally stored basket draft when the API has no baskets", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      json: async () => ({}),
    } as Response)
    writeBasketDraft({
      name: "Draft basket",
      selected_products: [
        { product_name: "Tea", price: "120", mrp: "140", unit: "250 g", image_url: "https://example.com/tea.png", image_bank_id: null },
      ],
    })

    render(<BasketSelector selectedBasketId={null} onSelect={vi.fn()} language="en" />)

    await screen.findByText("Draft basket")
    expect(screen.getByText("1 product")).toBeInTheDocument()
  })
})
