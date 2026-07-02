import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import LibraryPage from "@/app/(app)/library/page"
import { LOCAL_IMAGES_KEY } from "@/lib/image-storage"
import { clearProductLibrarySearchCache } from "@/lib/product-library-search"

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

vi.mock("@/components/library/AddToBasketMenu", () => ({
  AddToBasketMenu: () => null,
}))

vi.mock("@/components/catalog/VirtualGrid", () => ({
  VirtualGrid: <T,>({
    items,
    getKey,
    renderItem,
  }: {
    items: T[]
    getKey: (item: T) => string
    renderItem: (item: T, index: number) => ReactNode
  }) => (
    <div data-testid="virtual-grid">
      {items.map((item, index) => (
        <div key={getKey(item)}>{renderItem(item, index)}</div>
      ))}
    </div>
  ),
}))

type SearchRow = {
  id: string
  display_name: string
  canonical_name?: string
  brand?: string | null
  category?: string | null
}

function row(input: SearchRow) {
  return {
    canonical_name: input.canonical_name ?? input.display_name,
    brand: null,
    category: null,
    image_url: `/${input.id}.png`,
    thumb_url: `/${input.id}.webp`,
    variants: null,
    source: "system",
    needs_details: false,
    popularity_score: 10,
    ...input,
  }
}

function okJson(data: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => data,
  }
}

function failedJson(status = 500, data: unknown = { error: "Search failed" }) {
  return {
    ok: false,
    status,
    json: async () => data,
  }
}

function searchUrls(fetchMock: ReturnType<typeof vi.fn>) {
  return fetchMock.mock.calls
    .map(([input]) => String(input))
    .filter((url) => url.includes("/api/image-bank/search"))
    .map((url) => new URL(url, "https://example.test"))
}

function getLibraryTab(label: string) {
  const tab = screen.getAllByRole("button").find((button) => {
    const text = button.textContent?.replace(/\s+/g, " ").trim()
    return text?.startsWith(label) && button.querySelector("span")
  })
  if (!tab) throw new Error(`Could not find Library tab: ${label}`)
  return tab
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

async function flushDebounce() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 325))
  })
}

describe("Library page image-bank search", () => {
  beforeEach(() => {
    vi.useRealTimers()
    vi.clearAllMocks()
    vi.unstubAllGlobals()
    localStorage.clear()
    clearProductLibrarySearchCache()
  })

  it("opens on All Images with branded-first full-bank results", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), "https://example.test")
      if (url.pathname === "/api/image-bank/facets") {
        return okJson({ categories: ["tea-coffee"], brands: ["Tata"], total: 5315 })
      }
      return okJson({
        items: [
          row({ id: "tata-tea", display_name: "Tata Tea Premium", brand: "Tata", category: "tea-coffee" }),
          row({ id: "loose-tea", display_name: "Loose Tea", brand: null, category: "tea-coffee" }),
        ],
        count: 5315,
      })
    })
    vi.stubGlobal("fetch", fetchMock)

    render(<LibraryPage />)

    expect(screen.getByTestId("library-product-search-shell")).toHaveClass("border-[#FACC15]")

    await waitFor(() => {
      const latest = searchUrls(fetchMock).at(-1)
      expect(latest?.searchParams.get("q")).toBeNull()
      expect(latest?.searchParams.get("source")).toBe("system")
      expect(latest?.searchParams.get("sort")).toBe("branded_first")
      expect(latest?.searchParams.get("category")).toBeNull()
      expect(latest?.searchParams.get("brand")).toBeNull()
    })

    expect(await screen.findByText("Tata Tea Premium")).toBeInTheDocument()
    expect(screen.getByText("Loose Tea")).toBeInTheDocument()
    expect(getLibraryTab("All Images").className).toContain("border-[#ED1648]")
    expect(getLibraryTab("Popular").className).not.toContain("border-[#ED1648]")
  })

  it("runs typed searches against the system bank without keeping the Popular sort", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), "https://example.test")
      if (url.pathname === "/api/image-bank/facets") {
        return okJson({ categories: ["dairy"], brands: ["Amul"], total: 25 })
      }
      return okJson({
        items: [row({ id: "dahi", display_name: "Amul Dahi Curd", brand: "Amul", category: "dairy" })],
        count: 1,
      })
    })
    vi.stubGlobal("fetch", fetchMock)

    render(<LibraryPage />)

    await waitFor(() => expect(searchUrls(fetchMock).length).toBeGreaterThan(0))

    fireEvent.change(screen.getByPlaceholderText(/Search biscuits/i), { target: { value: "DAHI" } })
    await flushDebounce()

    await waitFor(() => {
      const latest = searchUrls(fetchMock).at(-1)
      expect(latest?.searchParams.get("q")).toBe("DAHI")
      expect(latest?.searchParams.get("source")).toBe("system")
      expect(latest?.searchParams.get("sort")).toBe("branded_first")
    })
  })

  it("starts typed product searches after a short debounce", async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), "https://example.test")
      if (url.pathname === "/api/image-bank/facets") {
        return okJson({ categories: ["dairy"], brands: ["Amul"], total: 25 })
      }
      return okJson({
        items: [row({ id: "dahi", display_name: "Amul Dahi Curd", brand: "Amul", category: "dairy" })],
        count: 1,
      })
    })
    vi.stubGlobal("fetch", fetchMock)

    render(<LibraryPage />)

    fireEvent.change(screen.getByPlaceholderText(/Search biscuits/i), { target: { value: "DAHI" } })
    await act(async () => {
      vi.advanceTimersByTime(175)
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(searchUrls(fetchMock).some((url) => url.searchParams.get("q") === "DAHI")).toBe(true)
    vi.useRealTimers()
  })

  it("keeps current results visible while a new product search is loading", async () => {
    const amulResponse = deferred<ReturnType<typeof okJson>>()
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = new URL(String(input), "https://example.test")
      if (url.pathname === "/api/image-bank/facets") {
        return Promise.resolve(okJson({ categories: ["dairy", "tea-coffee"], brands: ["Amul", "Tata"], total: 25 }))
      }
      if (url.searchParams.get("q") === "AMUL") return amulResponse.promise
      return Promise.resolve(
        okJson({
          items: [row({ id: "tata-tea", display_name: "Tata Tea Premium", brand: "Tata", category: "tea-coffee" })],
          count: 1,
        })
      )
    })
    vi.stubGlobal("fetch", fetchMock)

    render(<LibraryPage />)

    expect(await screen.findByText("Tata Tea Premium")).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText(/Search biscuits/i), { target: { value: "AMUL" } })
    await flushDebounce()
    await waitFor(() => expect(searchUrls(fetchMock).at(-1)?.searchParams.get("q")).toBe("AMUL"))

    expect(screen.getByText("Tata Tea Premium")).toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent("Searching...")

    await act(async () => {
      amulResponse.resolve(
        okJson({
          items: [row({ id: "amul-dahi", display_name: "Amul Dahi Curd", brand: "Amul", category: "dairy" })],
          count: 1,
        })
      )
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(await screen.findByText("Amul Dahi Curd")).toBeInTheDocument()
    expect(screen.queryByText("Tata Tea Premium")).toBeNull()
  })

  it("returns to All Images with branded-first results when the search query is cleared", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), "https://example.test")
      if (url.pathname === "/api/image-bank/facets") {
        return okJson({ categories: ["dairy"], brands: ["Amul"], total: 25 })
      }
      if (url.searchParams.get("q") === "DAHI") {
        return okJson({
          items: [row({ id: "dahi", display_name: "Amul Dahi Curd", brand: "Amul", category: "dairy" })],
          count: 1,
        })
      }
      return okJson({
        items: [row({ id: "default", display_name: "Tata Tea Premium", brand: "Tata", category: "tea-coffee" })],
        count: 1,
      })
    })
    vi.stubGlobal("fetch", fetchMock)

    render(<LibraryPage />)
    const searchInput = screen.getByPlaceholderText(/Search biscuits/i)

    fireEvent.click(getLibraryTab("Popular"))
    await waitFor(() => expect(searchUrls(fetchMock).at(-1)?.searchParams.get("sort")).toBe("popular"))

    fireEvent.change(searchInput, { target: { value: "DAHI" } })
    await flushDebounce()
    await waitFor(() => expect(searchUrls(fetchMock).at(-1)?.searchParams.get("q")).toBe("DAHI"))

    fireEvent.change(searchInput, { target: { value: "" } })
    await flushDebounce()

    await waitFor(() => {
      expect(screen.getByText("Tata Tea Premium")).toBeInTheDocument()
      expect(screen.queryByText("Amul Dahi Curd")).toBeNull()
      expect(screen.queryByRole("button", { name: /Search Results/i })).toBeNull()
      expect(getLibraryTab("All Images").className).toContain("border-[#ED1648]")
    })
    expect(getLibraryTab("Popular").className).not.toContain("border-[#ED1648]")
  })

  it("ignores stale search responses that resolve after a newer query", async () => {
    const dahiResponse = deferred<ReturnType<typeof okJson>>()
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = new URL(String(input), "https://example.test")
      if (url.pathname === "/api/image-bank/facets") {
        return Promise.resolve(okJson({ categories: ["dairy", "tea-coffee"], brands: ["Amul", "Tata"], total: 25 }))
      }
      const query = url.searchParams.get("q")
      if (query === "DAHI") return dahiResponse.promise
      if (query === "TATA") {
        return Promise.resolve(
          okJson({
            items: [row({ id: "tata", display_name: "Tata Tea Premium", brand: "Tata", category: "tea-coffee" })],
            count: 1,
          })
        )
      }
      return Promise.resolve(
        okJson({
          items: [row({ id: "default", display_name: "Tata Tea Premium", brand: "Tata", category: "tea-coffee" })],
          count: 1,
        })
      )
    })
    vi.stubGlobal("fetch", fetchMock)

    render(<LibraryPage />)
    const searchInput = screen.getByPlaceholderText(/Search biscuits/i)

    fireEvent.change(searchInput, { target: { value: "DAHI" } })
    await flushDebounce()
    await waitFor(() => expect(searchUrls(fetchMock).at(-1)?.searchParams.get("q")).toBe("DAHI"))

    fireEvent.change(searchInput, { target: { value: "TATA" } })
    await flushDebounce()

    expect(await screen.findByText("Tata Tea Premium")).toBeInTheDocument()

    await act(async () => {
      dahiResponse.resolve(
        okJson({
          items: [row({ id: "dahi", display_name: "Amul Dahi Curd", brand: "Amul", category: "dairy" })],
          count: 1,
        })
      )
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(screen.queryByText("Amul Dahi Curd")).toBeNull()
    expect(screen.getByText("Tata Tea Premium")).toBeInTheDocument()
  })

  it("shows a retryable system-search error instead of falling back to upload-only matches", async () => {
    localStorage.setItem(
      LOCAL_IMAGES_KEY,
      JSON.stringify([
        {
          id: "upload-dahi",
          display_name: "Store Dahi Photo",
          image_url: "/upload-dahi.png",
          created_at: "2026-06-20T10:00:00.000Z",
          source: "library-upload",
          brand: "Store",
          category: "dairy",
          aliases: ["dahi"],
        },
      ])
    )

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), "https://example.test")
      if (url.pathname === "/api/image-bank/facets") {
        return okJson({ categories: ["dairy"], brands: ["Amul"], total: 25 })
      }
      if (url.searchParams.get("q") === "DAHI") return failedJson()
      return okJson({
        items: [row({ id: "default", display_name: "Tata Tea Premium", brand: "Tata", category: "tea-coffee" })],
        count: 1,
      })
    })
    vi.stubGlobal("fetch", fetchMock)

    render(<LibraryPage />)

    fireEvent.change(screen.getByPlaceholderText(/Search biscuits/i), { target: { value: "DAHI" } })
    await flushDebounce()

    expect(await screen.findByText("Could not load the system image bank.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Retry/i })).toBeInTheDocument()
    expect(screen.queryByText("Store Dahi Photo")).toBeNull()
    expect(screen.getByRole("button", { name: /My Uploads\s*1/i })).toBeInTheDocument()
  })
})
