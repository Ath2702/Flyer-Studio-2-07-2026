import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ConfirmDialogProvider } from "@/components/common/ConfirmDialogProvider"
import { ChooseFromBasketsButton } from "@/components/editor/panels/ChooseFromBasketsButton"
import { useEditorStore } from "@/lib/editor-store"
import { loadBasketIntoEditor } from "@/lib/load-basket-into-editor"
import { sampleProducts } from "@/lib/sample-data"
import { sampleTemplates } from "@/lib/sample-templates"
import type { BasketSummary } from "@/lib/baskets"

vi.mock("@/lib/load-basket-into-editor", () => ({
  loadBasketIntoEditor: vi.fn(async () => true),
}))

const baskets: BasketSummary[] = [
  {
    id: "basket-1",
    store_id: "store-1",
    name: "biscuit",
    item_count: 15,
    item_image_urls: [],
    preview_image_url: null,
    created_at: "2026-06-20T10:00:00.000Z",
  },
]

function setupEditorProducts(count = 15) {
  const zones = JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
  zones.productGrid.productIds = Array.from({ length: count }, (_, index) => sampleProducts[index % sampleProducts.length].id)
  zones.productGrid.productCount = count
  useEditorStore.getState().init("choose-basket-test", zones)
  useEditorStore.getState().setProducts(sampleProducts)
}

function renderButton() {
  return render(
    <ConfirmDialogProvider>
      <ChooseFromBasketsButton />
    </ConfirmDialogProvider>
  )
}

async function openConfirmation() {
  fireEvent.click(screen.getByRole("button", { name: /Choose from Baskets/i }))
  const basketButton = await screen.findByRole("button", { name: /biscuit/i })

  fireEvent.click(basketButton)

  await screen.findByRole("alertdialog")
  return basketButton
}

describe("ChooseFromBasketsButton", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ baskets }),
      }))
    )
    setupEditorProducts(15)
  })

  it("tints only the basket icon green, leaving the button itself neutral", () => {
    renderButton()

    const icon = screen.getByTestId("choose-baskets-icon")
    expect(icon).toHaveClass("text-emerald-600")

    const button = screen.getByRole("button", { name: /Choose from Baskets/i })
    // The whole control stays neutral (outline variant) — no green background/text.
    expect(button.className).not.toMatch(/bg-(green|emerald)/)
    expect(button.className).not.toMatch(/text-(green|emerald)/)
  })

  it("shows basket replacement as a centered top-layer modal with dimmed background", async () => {
    renderButton()

    const basketButton = await openConfirmation()

    expect(screen.getByRole("heading", { name: "Load basket?" })).toBeInTheDocument()
    expect(screen.getByText(/This will replace the current 15 products with/)).toBeInTheDocument()
    expect(screen.getByText("“biscuit”")).toHaveClass("font-semibold")
    expect(screen.getByRole("button", { name: "Keep current" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Replace products" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Close confirmation" })).toBeInTheDocument()

    expect(screen.getByTestId("alert-dialog-overlay")).toHaveClass("z-[220]", "bg-black/75")
    expect(document.querySelector("[data-slot='alert-dialog-content']")).toHaveClass("z-[221]", "sm:max-w-[420px]")
    expect(basketButton).toBeDisabled()
  })

  it("keeps current products when cancelled or closed", async () => {
    renderButton()

    const basketButton = await openConfirmation()

    fireEvent.click(screen.getByRole("button", { name: "Keep current" }))

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument())
    expect(loadBasketIntoEditor).not.toHaveBeenCalled()

    fireEvent.click(basketButton)
    await screen.findByRole("alertdialog")
    fireEvent.click(screen.getByRole("button", { name: "Close confirmation" }))

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument())
    expect(loadBasketIntoEditor).not.toHaveBeenCalled()
  })

  it("replaces products after confirmation", async () => {
    renderButton()

    await openConfirmation()

    fireEvent.click(screen.getByRole("button", { name: "Replace products" }))

    await waitFor(() => expect(loadBasketIntoEditor).toHaveBeenCalledTimes(1))
    expect(loadBasketIntoEditor).toHaveBeenCalledWith(
      baskets[0],
      expect.objectContaining({
        setProducts: expect.any(Function),
        setProductStates: expect.any(Function),
        updateZones: expect.any(Function),
      })
    )
  })
})
