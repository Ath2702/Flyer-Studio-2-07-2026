import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  buildProductLibrarySearchCacheKey,
  clearProductLibrarySearchCache,
  searchProductLibrary,
  shouldRequestProductLibraryPage,
} from "@/lib/product-library-search"

describe("product library search cache", () => {
  beforeEach(() => {
    clearProductLibrarySearchCache()
    vi.unstubAllGlobals()
  })

  it("does not request one-character typed searches without filters", () => {
    expect(shouldRequestProductLibraryPage({ query: "a", category: "", brand: "", source: "system" })).toBe(false)
    expect(shouldRequestProductLibraryPage({ query: "a", category: "dairy", brand: "", source: "system" })).toBe(true)
    expect(shouldRequestProductLibraryPage({ query: "", category: "", brand: "", source: "system" })).toBe(true)
  })

  it("keys cache entries by filters, sort, and offset", () => {
    const first = buildProductLibrarySearchCacheKey({
      query: "amul",
      category: "dairy",
      brand: "Amul",
      source: "system",
      sort: "popular",
      limit: 48,
      offset: 0,
    })
    const second = buildProductLibrarySearchCacheKey({
      query: "amul",
      category: "dairy",
      brand: "Amul",
      source: "system",
      sort: "popular",
      limit: 48,
      offset: 48,
    })

    expect(first).not.toBe(second)
    expect(first).toContain("amul")
    expect(first).toContain("dairy")
    expect(first).toContain("popular")
  })

  it("reuses cached results for repeated catalog requests", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        items: [{ id: "p1", display_name: "Amul Milk", image_url: "/amul.png" }],
        count: 1,
        nextOffset: null,
      }),
    }))
    vi.stubGlobal("fetch", fetchMock)

    const params = { query: "amul", category: "dairy", source: "system" as const, limit: 48, offset: 0 }
    const first = await searchProductLibrary(params)
    const second = await searchProductLibrary(params)

    expect(first.items).toEqual(second.items)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("dedupes concurrent catalog requests for the same key", async () => {
    let resolveFetch!: (value: {
      ok: boolean
      json: () => Promise<{ items: Array<{ id: string; display_name: string; image_url: string }>; count: number }>
    }) => void
    const fetchMock = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve
        })
    )
    vi.stubGlobal("fetch", fetchMock)

    const params = { query: "tea", category: "tea-coffee", source: "system" as const, limit: 48, offset: 0 }
    const first = searchProductLibrary(params)
    const second = searchProductLibrary(params)

    expect(first).toBe(second)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    resolveFetch({
      ok: true,
      json: async () => ({
        items: [{ id: "tea", display_name: "Tata Tea", image_url: "/tea.png" }],
        count: 1,
      }),
    })

    await expect(first).resolves.toMatchObject({ count: 1 })
  })
})
