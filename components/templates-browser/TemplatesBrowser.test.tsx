import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { TemplatesBrowser } from "@/components/templates-browser/TemplatesBrowser"
import { saveStoreProfile, STORE_PROFILE_KEY } from "@/lib/store-profile"

const push = vi.fn()
const replace = vi.fn()

vi.mock("next/navigation", () => ({
  usePathname: () => "/templates",
  useRouter: () => ({ push, replace }),
  useSearchParams: () => new URLSearchParams(),
}))

describe("TemplatesBrowser", () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  afterEach(() => {
    push.mockClear()
    replace.mockClear()
    localStorage.clear()
    sessionStorage.clear()
  })

  it("shows the store setup banner only while required store profile fields are incomplete", async () => {
    const { rerender } = render(<TemplatesBrowser />)

    expect(await screen.findByText("Add your store info first")).toBeInTheDocument()

    saveStoreProfile({ name: "Name Only Mart", address: "MG Road" })
    rerender(<TemplatesBrowser />)

    expect(await screen.findByText("Add your store info first")).toBeInTheDocument()

    saveStoreProfile({
      name: "Complete Mart",
      logo_url: "data:image/png;base64,logo",
      address: "MG Road",
      whatsapp_number: "+91 9876543210",
    })
    rerender(<TemplatesBrowser />)

    await waitFor(() => {
      expect(screen.queryByText("Add your store info first")).toBeNull()
    })

    expect(JSON.parse(localStorage.getItem(STORE_PROFILE_KEY) ?? "{}")).toMatchObject({
      name: "Complete Mart",
      logo_url: "data:image/png;base64,logo",
      address: "MG Road",
      whatsapp_number: "+91 9876543210",
    })
  })

  it("does not render the MVP-disabled AI template generator UI", () => {
    render(<TemplatesBrowser />)

    expect(screen.queryByText("Generate a new template with AI")).toBeNull()
    expect(screen.queryByText("Type a theme and create matching copy, colors, and hero artwork in seconds.")).toBeNull()
    expect(screen.queryByText("Powered by Gemini. Hero artwork by Pollinations.")).toBeNull()
    expect(screen.queryByRole("button", { name: "Generate" })).toBeNull()
    expect(screen.queryByText("Create a flyer from a saved basket in one flow.")).toBeNull()
    expect(screen.queryByRole("button", { name: "Open AI Lab" })).toBeNull()
    expect(screen.getAllByTestId("template-card").length).toBeGreaterThan(0)
  })

  it("renders templates in load-more batches and resets the visible count when search changes", async () => {
    render(<TemplatesBrowser />)

    await waitFor(() => {
      expect(screen.getAllByTestId("template-card")).toHaveLength(8)
    })
    expect(screen.queryByText("End of Templates")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Load more templates" }))

    await waitFor(() => {
      expect(screen.getAllByTestId("template-card").length).toBeGreaterThan(8)
    })

    fireEvent.change(screen.getByPlaceholderText("Search templates..."), { target: { value: " " } })

    await waitFor(() => {
      expect(screen.getAllByTestId("template-card")).toHaveLength(8)
    })
    expect(screen.queryByText("End of Templates")).not.toBeInTheDocument()
  })
})
