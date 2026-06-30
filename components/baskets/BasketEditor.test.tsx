import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { BasketEditor } from "@/components/baskets/BasketEditor"
import { basketDraftKey, writeBasketDraft } from "@/lib/basket-draft"

const router = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}))

vi.mock("@/components/product-lookup/ProductLookupDialog", () => ({
  ProductLookupDialog: ({
    open,
    mode,
    onPick,
    onPickMany,
    onOpenChange,
  }: {
    open: boolean
    mode?: "single" | "multi"
    onPick?: (pick: { id: string; display_name: string; image_url: string; price: number | null; mrp: number | null }) => void
    onPickMany?: (picks: { id: string; display_name: string; image_url: string; price: number | null; mrp: number | null }[]) => void
    onOpenChange: (open: boolean) => void
  }) => {
    if (!open) return null
    if (mode === "multi") {
      return (
        <div data-testid="mock-bulk-lookup">
          <button
            type="button"
            onClick={() => {
              onPickMany?.([
                { id: "tea-tata", display_name: "Tata Tea", image_url: "/tea.png", price: 45, mrp: 55 },
                { id: "oil-sunflower", display_name: "Sunflower Oil", image_url: "/oil.png", price: 160, mrp: 180 },
              ])
              onOpenChange(false)
            }}
          >
            Select two products
          </button>
        </div>
      )
    }

    return (
      <div data-testid="mock-single-lookup">
        <button
          type="button"
          onClick={() => {
            onPick?.({ id: "tea-tata", display_name: "Tata Tea", image_url: "/tea.png", price: 45, mrp: 55 })
            onOpenChange(false)
          }}
        >
          Select Tata Tea
        </button>
      </div>
    )
  },
}))

function renderNewBasket() {
  return render(
    <BasketEditor
      mode="new"
      title="Create basket"
      subtitle="Pick products"
      backHref="/baskets"
    />
  )
}

function renderNewBasketWithInternalNav() {
  return render(
    <>
      <a href="/templates">Templates</a>
      <BasketEditor
        mode="new"
        title="Create basket"
        subtitle="Pick products"
        backHref="/baskets"
      />
    </>
  )
}

function readDraft() {
  return JSON.parse(localStorage.getItem(basketDraftKey()) ?? "null") as {
    selected_product_ids: string[]
    selected_products: { product_name: string; image_bank_id: string | null }[]
  } | null
}

describe("BasketEditor draft recovery", () => {
  beforeEach(() => {
    localStorage.clear()
    router.push.mockReset()
    router.refresh.mockReset()
    vi.restoreAllMocks()
  })

  it("writes and updates a local draft when products are selected or removed", async () => {
    renderNewBasket()

    fireEvent.click(screen.getByTestId("add-product"))
    fireEvent.click(screen.getByText("Select two products"))

    await waitFor(() => {
      expect(readDraft()?.selected_product_ids).toEqual(["tea-tata", "oil-sunflower"])
    })

    fireEvent.click(screen.getAllByLabelText("Remove product")[0])

    await waitFor(() => {
      expect(readDraft()?.selected_product_ids).toEqual(["oil-sunflower"])
    })
  }, 15000)

  it("offers recovery for an existing draft", () => {
    writeBasketDraft({
      name: "Weekend tea",
      selected_products: [
        { product_name: "Tata Tea", price: "45", mrp: "55", unit: "", image_url: "/tea.png", image_bank_id: "tea-tata" },
        { product_name: "Sunflower Oil", price: "160", mrp: "180", unit: "", image_url: "/oil.png", image_bank_id: "oil-sunflower" },
      ],
    })

    renderNewBasket()

    expect(screen.getByText("Unsaved basket draft found")).toBeInTheDocument()
    expect(screen.getByText("You selected 2 products but did not create the basket.")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Continue draft" }))
    expect(screen.getByDisplayValue("Tata Tea")).toBeInTheDocument()
    expect(screen.getByDisplayValue("Sunflower Oil")).toBeInTheDocument()
    expect(screen.queryByText("Unsaved basket draft found")).not.toBeInTheDocument()
  }, 15000)

  it("discards an existing local draft from the recovery banner", () => {
    writeBasketDraft({
      selected_products: [
        { product_name: "Tata Tea", price: "45", mrp: "55", unit: "", image_url: "/tea.png", image_bank_id: "tea-tata" },
      ],
    })

    renderNewBasket()

    fireEvent.click(screen.getByRole("button", { name: "Discard draft" }))
    expect(localStorage.getItem(basketDraftKey())).toBeNull()
    expect(screen.queryByText("Unsaved basket draft found")).not.toBeInTheDocument()
  }, 15000)

  it("clears the local draft after a successful create", async () => {
    vi.spyOn(window, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ basket: { id: "basket-1" } }),
    } as Response)

    renderNewBasket()
    fireEvent.change(screen.getByLabelText(/Basket Name/), { target: { value: "Weekend basket" } })
    fireEvent.click(screen.getByTestId("add-product"))
    fireEvent.click(screen.getByText("Select two products"))

    await waitFor(() => expect(readDraft()).not.toBeNull())

    fireEvent.click(screen.getByRole("button", { name: /Save Basket/ }))

    await waitFor(() => {
      expect(localStorage.getItem(basketDraftKey())).toBeNull()
    })
  }, 15000)

  it("warns on tab close only when a new basket has unsaved selected products", async () => {
    const preventDefault = vi.fn()
    renderNewBasket()

    const emptyEvent = new Event("beforeunload", { cancelable: true }) as BeforeUnloadEvent
    Object.defineProperty(emptyEvent, "preventDefault", { value: preventDefault })
    window.dispatchEvent(emptyEvent)
    expect(preventDefault).not.toHaveBeenCalled()

    fireEvent.click(screen.getByTestId("add-product"))
    fireEvent.click(screen.getByText("Select two products"))
    await waitFor(() => expect(readDraft()).not.toBeNull())

    const dirtyEvent = new Event("beforeunload", { cancelable: true }) as BeforeUnloadEvent
    Object.defineProperty(dirtyEvent, "preventDefault", { value: preventDefault })
    window.dispatchEvent(dirtyEvent)

    expect(preventDefault).toHaveBeenCalled()
  }, 15000)

  it("opens the required save/discard/cancel guard for dirty internal navigation", async () => {
    renderNewBasketWithInternalNav()
    fireEvent.change(screen.getByLabelText(/Basket Name/), { target: { value: "Weekend basket" } })
    fireEvent.click(screen.getByTestId("add-product"))
    fireEvent.click(screen.getByText("Select two products"))
    await waitFor(() => expect(readDraft()?.selected_products).toHaveLength(2))

    fireEvent.click(screen.getByRole("link", { name: "Templates" }))

    expect(screen.getByText("Save basket before leaving?")).toBeInTheDocument()
    expect(screen.getByText("You have unsaved basket changes. Save now so your products are not lost.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Save and leave" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Leave without saving" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument()
    expect(router.push).not.toHaveBeenCalled()
  }, 15000)

  it("waits for a successful server save before leaving dirty basket navigation", async () => {
    let resolveSave!: (response: Response) => void
    vi.spyOn(window, "fetch").mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveSave = resolve
      })
    )

    renderNewBasketWithInternalNav()
    fireEvent.change(screen.getByLabelText(/Basket Name/), { target: { value: "Weekend basket" } })
    fireEvent.click(screen.getByTestId("add-product"))
    fireEvent.click(screen.getByText("Select two products"))
    await waitFor(() => expect(readDraft()?.selected_products).toHaveLength(2))

    fireEvent.click(screen.getByRole("link", { name: "Templates" }))
    fireEvent.click(screen.getByRole("button", { name: "Save and leave" }))

    expect(router.push).not.toHaveBeenCalled()
    resolveSave({
      ok: true,
      json: async () => ({ basket: { id: "basket-1" } }),
    } as Response)

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/templates"))
    expect(localStorage.getItem(basketDraftKey())).toBeNull()
  }, 15000)

  it("does not background flush while a manual save is already in progress", async () => {
    let resolveSave!: (response: Response) => void
    const fetchSpy = vi.spyOn(window, "fetch").mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveSave = resolve
      })
    )

    renderNewBasket()
    fireEvent.change(screen.getByLabelText(/Basket Name/), { target: { value: "Weekend basket" } })
    fireEvent.click(screen.getByTestId("add-product"))
    fireEvent.click(screen.getByText("Select two products"))
    await waitFor(() => expect(readDraft()?.selected_products).toHaveLength(2))

    fireEvent.click(screen.getByTestId("save-basket"))
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1))

    const unloadEvent = new Event("beforeunload", { cancelable: true }) as BeforeUnloadEvent
    window.dispatchEvent(unloadEvent)

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    resolveSave({
      ok: true,
      json: async () => ({ basket: { id: "basket-1" } }),
    } as Response)
  }, 15000)

  it("keeps the user on the basket page when save-and-leave server save fails", async () => {
    vi.spyOn(window, "fetch").mockResolvedValue({
      ok: false,
      json: async () => ({ error: "Database unavailable" }),
    } as Response)

    renderNewBasketWithInternalNav()
    fireEvent.change(screen.getByLabelText(/Basket Name/), { target: { value: "Weekend basket" } })
    fireEvent.click(screen.getByTestId("add-product"))
    fireEvent.click(screen.getByText("Select two products"))
    await waitFor(() => expect(readDraft()?.selected_products).toHaveLength(2))

    fireEvent.click(screen.getByRole("link", { name: "Templates" }))
    fireEvent.click(screen.getByRole("button", { name: "Save and leave" }))

    await waitFor(() => expect(screen.getByText("Database unavailable")).toBeInTheDocument())
    expect(router.push).not.toHaveBeenCalled()
    expect(readDraft()?.selected_products).toHaveLength(2)
  }, 15000)

  it("does not lose a 15-product basket on internal navigation when save succeeds", async () => {
    vi.spyOn(window, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ basket: { id: "basket-15" } }),
    } as Response)

    renderNewBasketWithInternalNav()
    fireEvent.change(screen.getByLabelText(/Basket Name/), { target: { value: "Monthly basket" } })

    for (let index = 0; index < 14; index += 1) {
      fireEvent.click(screen.getByRole("button", { name: /Add Empty Slot/ }))
    }
    const productInputs = screen.getAllByPlaceholderText("Product name")
    productInputs.forEach((input, index) => {
      fireEvent.change(input, { target: { value: `Product ${index + 1}` } })
    })

    fireEvent.click(screen.getByRole("link", { name: "Templates" }))
    fireEvent.click(screen.getByRole("button", { name: "Save and leave" }))

    await waitFor(() => expect(window.fetch).toHaveBeenCalledWith(
      "/api/baskets",
      expect.objectContaining({
        body: expect.stringContaining("Product 15"),
      })
    ))
    const body = JSON.parse((vi.mocked(window.fetch).mock.calls[0][1] as RequestInit).body as string)
    expect(body.items).toHaveLength(15)
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/templates"))
  }, 15000)
})
