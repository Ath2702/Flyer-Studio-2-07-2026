import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import FlyersPage from "@/app/(app)/flyers/page"
import type { FlyerListItem } from "@/lib/flyer-db"

const listUserFlyersMock = vi.hoisted(() => vi.fn())

vi.mock("@/lib/flyer-db", () => ({
  listUserFlyers: listUserFlyersMock,
}))

function flyer(input: Partial<FlyerListItem> & Pick<FlyerListItem, "id" | "title">): FlyerListItem {
  const { id, title, ...overrides } = input
  return {
    id,
    title,
    status: "unfinished",
    created_at: "2026-06-13T08:00:00.000Z",
    updated_at: "2026-06-14T09:30:00.000Z",
    template_id: null,
    template_name: "Weekend Big Deals",
    template_slug: "weekend-big-deals",
    language: "en",
    preview_image_url: "/templates/hero/weekend-big-deals.png",
    thumbnail_url: "/templates/hero/weekend-big-deals.png",
    last_export_format: null,
    last_downloaded_at: null,
    last_shared_at: null,
    last_printed_at: null,
    source: "local",
    ...overrides,
  }
}

describe("My Flyers page", () => {
  beforeEach(() => {
    listUserFlyersMock.mockReset()
  })

  it("shows the improved empty state with template and AI Lab CTAs", async () => {
    listUserFlyersMock.mockResolvedValue([])

    render(<FlyersPage />)

    expect(await screen.findByRole("heading", { name: "My Flyers" })).toBeInTheDocument()
    expect(await screen.findByRole("heading", { name: "No flyers yet" })).toBeInTheDocument()
    expect(screen.getByText("Pick a template or use AI Lab to create your first flyer.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Browse Templates" })).toHaveAttribute("href", "/templates")
    expect(screen.getByRole("link", { name: "Open AI Lab" })).toHaveAttribute("href", "/ai-lab")
  })

  it("renders saved, unfinished, and downloaded flyer records with edit links", async () => {
    const flyers: FlyerListItem[] = [
      {
        id: "remote-saved",
        title: "Fresh Produce Friday",
        status: "saved",
        created_at: "2026-06-13T08:00:00.000Z",
        updated_at: "2026-06-14T09:30:00.000Z",
        template_id: "template-1",
        template_name: "Fresh Today",
        template_slug: "fresh-today",
        language: "en",
        preview_image_url: "/templates/hero/fresh-today.png",
        thumbnail_url: "/templates/hero/fresh-today.png",
        last_export_format: null,
        last_downloaded_at: null,
        last_shared_at: null,
        source: "remote",
      },
      {
        id: "local-draft",
        title: "Weekend Draft",
        status: "unfinished",
        created_at: null,
        updated_at: "2026-06-14T10:00:00.000Z",
        template_id: null,
        template_name: "Weekend Big Deals",
        template_slug: "weekend-big-deals",
        language: "mr",
        preview_image_url: "/templates/hero/weekend-big-deals.png",
        thumbnail_url: "/templates/hero/weekend-big-deals.png",
        last_export_format: null,
        last_downloaded_at: null,
        last_shared_at: null,
        source: "local",
      },
      {
        id: "downloaded-flyer",
        title: "Downloaded Flyer",
        status: "downloaded",
        created_at: "2026-06-12T08:00:00.000Z",
        updated_at: "2026-06-14T11:00:00.000Z",
        template_id: "template-2",
        template_name: "Daily Staples",
        template_slug: "daily-staples-super-sale",
        language: "hi",
        preview_image_url: "/templates/hero/daily-staples-super-sale.png",
        thumbnail_url: "/templates/hero/daily-staples-super-sale.png",
        last_export_format: "png",
        last_downloaded_at: "2026-06-14T11:00:00.000Z",
        last_shared_at: null,
        source: "remote",
      },
    ]
    listUserFlyersMock.mockResolvedValue(flyers)

    render(<FlyersPage />)

    expect(await screen.findByRole("heading", { name: "My Flyers" })).toBeInTheDocument()
    expect(screen.getByText("Fresh Produce Friday")).toBeInTheDocument()
    expect(screen.getByText("Weekend Draft")).toBeInTheDocument()
    expect(screen.getByText("Downloaded Flyer")).toBeInTheDocument()
    expect(screen.getByTestId("flyer-status-remote-saved")).toHaveTextContent("Saved")
    expect(screen.getByTestId("flyer-status-local-draft")).toHaveTextContent("Unfinished")
    expect(screen.getByText("Saved locally")).toBeInTheDocument()
    expect(screen.getByTestId("flyer-status-downloaded-flyer")).toHaveTextContent("Downloaded")
    expect(screen.getByRole("link", { name: "Edit Fresh Produce Friday" })).toHaveAttribute("href", "/studio/remote-saved")
    expect(screen.getByRole("link", { name: "Download again Downloaded Flyer" })).toHaveAttribute("href", "/studio/downloaded-flyer")
  })

  it("opens the exact flyer editor route when a card is clicked", async () => {
    const flyers: FlyerListItem[] = [
      {
        id: "exact-flyer-id",
        title: "Exact Flyer",
        status: "unfinished",
        created_at: null,
        updated_at: "2026-06-14T10:00:00.000Z",
        template_id: null,
        template_name: "Weekend Big Deals",
        template_slug: "weekend-big-deals",
        language: "en",
        preview_image_url: "/templates/hero/weekend-big-deals.png",
        thumbnail_url: "/templates/hero/weekend-big-deals.png",
        last_export_format: null,
        last_downloaded_at: null,
        last_shared_at: null,
        source: "local",
      },
    ]
    listUserFlyersMock.mockResolvedValue(flyers)

    render(<FlyersPage />)

    const cardLink = await screen.findByRole("link", { name: "Open Exact Flyer in editor" })
    expect(cardLink).toHaveAttribute("href", "/studio/exact-flyer-id")
    fireEvent.click(cardLink)

    await waitFor(() => expect(listUserFlyersMock).toHaveBeenCalledTimes(1))
  })

  it("renders My Flyers filter chips with counts", async () => {
    listUserFlyersMock.mockResolvedValue([
      flyer({ id: "draft-flyer", title: "Draft Flyer", status: "unfinished" }),
      flyer({ id: "saved-flyer", title: "Saved Flyer", status: "saved", source: "remote", product_states_count: 4 }),
      flyer({
        id: "downloaded-flyer",
        title: "Downloaded Flyer",
        status: "downloaded",
        source: "remote",
        last_downloaded_at: "2026-06-14T11:00:00.000Z",
        last_export_format: "png",
      }),
    ])

    render(<FlyersPage />)

    expect(await screen.findByRole("button", { name: "All 3" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Keep Editing 2" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Saved 3" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Downloaded 1" })).toBeInTheDocument()
  })

  it("filters All, Keep Editing, Saved, and Downloaded flyers without duplicating cards", async () => {
    listUserFlyersMock.mockResolvedValue([
      flyer({ id: "draft-flyer", title: "Draft Flyer", status: "unfinished" }),
      flyer({ id: "saved-flyer", title: "Saved Flyer", status: "saved", source: "remote", product_states_count: 4 }),
      flyer({
        id: "downloaded-flyer",
        title: "Downloaded Flyer",
        status: "downloaded",
        source: "remote",
        last_downloaded_at: "2026-06-14T11:00:00.000Z",
        last_export_format: "png",
      }),
    ])

    render(<FlyersPage />)

    expect(await screen.findByText("Draft Flyer")).toBeInTheDocument()
    expect(screen.getByText("Saved Flyer")).toBeInTheDocument()
    expect(screen.getByText("Downloaded Flyer")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Keep Editing 2" }))
    expect(screen.getByText("Draft Flyer")).toBeInTheDocument()
    expect(screen.getByText("Saved Flyer")).toBeInTheDocument()
    expect(screen.queryByText("Downloaded Flyer")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Saved 3" }))
    expect(screen.getByText("Draft Flyer")).toBeInTheDocument()
    expect(screen.getByText("Saved Flyer")).toBeInTheDocument()
    expect(screen.getByText("Downloaded Flyer")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Downloaded 1" }))
    expect(screen.queryByText("Draft Flyer")).not.toBeInTheDocument()
    expect(screen.queryByText("Saved Flyer")).not.toBeInTheDocument()
    expect(screen.getAllByText("Downloaded Flyer")).toHaveLength(1)

    fireEvent.click(screen.getByRole("button", { name: "All 3" }))
    expect(screen.getByText("Draft Flyer")).toBeInTheDocument()
    expect(screen.getByText("Saved Flyer")).toBeInTheDocument()
    expect(screen.getByText("Downloaded Flyer")).toBeInTheDocument()
  })

  it("shows helpful empty states for filtered results", async () => {
    listUserFlyersMock.mockResolvedValue([
      flyer({ id: "draft-flyer", title: "Draft Flyer", status: "draft", updated_at: null, source: "remote" }),
    ])

    render(<FlyersPage />)

    await screen.findByText("Draft Flyer")

    fireEvent.click(screen.getByRole("button", { name: "Downloaded 0" }))
    expect(screen.getByText("No downloaded flyers yet")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Saved 0" }))
    expect(screen.getByText("No saved flyers yet")).toBeInTheDocument()
  })

  it("includes export-count-only flyers in the Downloaded filter", async () => {
    listUserFlyersMock.mockResolvedValue([
      flyer({ id: "saved-flyer", title: "Saved Flyer", status: "saved", source: "remote" }),
      flyer({ id: "export-count-flyer", title: "Export Count Flyer", status: "saved", source: "remote", export_count: 2 }),
    ])

    render(<FlyersPage />)

    fireEvent.click(await screen.findByRole("button", { name: "Downloaded 1" }))

    expect(screen.queryByText("Saved Flyer")).not.toBeInTheDocument()
    expect(screen.getByText("Export Count Flyer")).toBeInTheDocument()
  })
})
