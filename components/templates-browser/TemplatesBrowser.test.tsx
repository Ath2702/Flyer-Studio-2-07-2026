import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { TemplatesBrowser } from "@/components/templates-browser/TemplatesBrowser"
import type { FlyerListItem } from "@/lib/flyer-db"
import { saveStoreProfile, STORE_PROFILE_KEY } from "@/lib/store-profile"

const push = vi.fn()
const replace = vi.fn()
const listUserFlyersMock = vi.hoisted(() => vi.fn())
let searchParams = ""

vi.mock("next/navigation", () => ({
  usePathname: () => "/templates",
  useRouter: () => ({ push, replace }),
  useSearchParams: () => new URLSearchParams(searchParams),
}))

vi.mock("@/lib/flyer-db", () => ({
  listUserFlyers: listUserFlyersMock,
}))

describe("TemplatesBrowser", () => {
  beforeEach(() => {
    searchParams = ""
    localStorage.clear()
    sessionStorage.clear()
    listUserFlyersMock.mockReset()
    listUserFlyersMock.mockResolvedValue([])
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
    let triggerIntersection = () => undefined
    class MockIntersectionObserver {
      constructor(callback: IntersectionObserverCallback) {
        triggerIntersection = () => {
          callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
        }
      }

      observe() {
        return undefined
      }

      disconnect() {
        return undefined
      }

      unobserve() {
        return undefined
      }

      takeRecords() {
        return []
      }
    }
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver)

    render(<TemplatesBrowser />)

    await waitFor(() => {
      expect(screen.getAllByTestId("template-card")).toHaveLength(20)
    })
    expect(screen.queryByText("End of Templates")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Load more templates" })).toBeNull()

    triggerIntersection()

    await waitFor(() => {
      expect(screen.getAllByTestId("template-card").length).toBeGreaterThan(20)
    })

    fireEvent.change(screen.getByPlaceholderText("Search templates..."), { target: { value: " " } })

    await waitFor(() => {
      expect(screen.getAllByTestId("template-card")).toHaveLength(20)
    })
    expect(screen.queryByText("End of Templates")).not.toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  it("uses the real My Flyers list inside the templates shortcut tab", async () => {
    const flyers: FlyerListItem[] = [
      {
        id: "real-flyer-id",
        title: "Real Saved Flyer",
        status: "saved",
        created_at: "2026-06-13T08:00:00.000Z",
        updated_at: "2026-06-14T09:30:00.000Z",
        template_id: "template-1",
        template_name: "Clean Today Confidence Every Day",
        template_slug: "clean-today-confidence-every-day",
        language: "en",
        preview_image_url: "/templates/hero/clean-today-confidence-every-day.png",
        thumbnail_url: "/templates/hero/clean-today-confidence-every-day.png",
        last_export_format: null,
        last_downloaded_at: null,
        last_shared_at: null,
        source: "remote",
      },
    ]
    searchParams = "tab=flyers"
    listUserFlyersMock.mockResolvedValue(flyers)

    render(<TemplatesBrowser />)

    expect(await screen.findByText("Real Saved Flyer")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "All 1" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Edit Real Saved Flyer" })).toHaveAttribute("href", "/studio/real-flyer-id")
    expect(screen.queryByText("Fresh Produce Friday")).not.toBeInTheDocument()
  })
})
