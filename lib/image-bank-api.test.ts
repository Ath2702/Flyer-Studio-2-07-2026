import { beforeEach, describe, expect, it, vi } from "vitest"

import { fetchImageBankFacets, fetchMyLibraryImageBank } from "@/lib/image-bank-api"
import { clearQueryCache } from "@/lib/client/query-cache"

function okJson(data: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => data,
  }
}

describe("image bank API client cache", () => {
  beforeEach(() => {
    clearQueryCache()
    vi.unstubAllGlobals()
  })

  it("caches repeated facet requests in memory", async () => {
    const fetchMock = vi.fn(async () => okJson({ categories: ["dairy"], brands: ["Amul"], total: 1 }))
    vi.stubGlobal("fetch", fetchMock)

    await expect(fetchImageBankFacets()).resolves.toEqual({ categories: ["dairy"], brands: ["Amul"], total: 1 })
    await expect(fetchImageBankFacets()).resolves.toEqual({ categories: ["dairy"], brands: ["Amul"], total: 1 })

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("caches the current user's previously used library only in memory", async () => {
    const fetchMock = vi.fn(async () => okJson({ results: [{ id: "p1", display_name: "Milk" }], count: 1 }))
    vi.stubGlobal("fetch", fetchMock)

    await expect(fetchMyLibraryImageBank()).resolves.toMatchObject({ count: 1 })
    await expect(fetchMyLibraryImageBank()).resolves.toMatchObject({ count: 1 })

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
