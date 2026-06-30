import { render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import EditBasketPage from "@/app/(app)/baskets/[id]/page"

vi.mock("@/components/baskets/BasketEditor", () => ({
  BasketEditor: ({ basketId, initialName }: { basketId?: string; initialName?: string }) => (
    <div data-testid="basket-editor">{basketId}:{initialName}</div>
  ),
}))

describe("EditBasketPage", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("loads a basket with plain Next 14 route params", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        basket: {
          id: "basket-1",
          name: "Weekend Basket",
          items: [],
        },
      }),
    }))
    vi.stubGlobal("fetch", fetchMock)

    render(<EditBasketPage params={{ id: "basket-1" }} />)

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/baskets/basket-1")
    })
    expect(await screen.findByTestId("basket-editor")).toHaveTextContent("basket-1:Weekend Basket")
  })
})
