import { beforeEach, describe, expect, it, vi } from "vitest"

import { fetchImageBankFacets, fetchMyLibraryImageBank, imageBankDisplayUrl, toProductPick, type ImageBankRow } from "@/lib/image-bank-api"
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

describe("image bank display image helpers", () => {
  it("uses thumb_url for display while preserving full image_url for selected products", () => {
    const row = {
      id: "amul-milk",
      canonical_name: "amul-milk",
      display_name: "Amul Milk",
      brand: "Amul",
      category: "dairy",
      image_url: "https://cdn.example.test/image-bank/system/amul-milk-full.png",
      thumb_url: "https://cdn.example.test/image-bank/system/thumbs/amul-milk-a1b2c3d4.webp",
      variants: { price: 42, mrp: 48 },
    } satisfies ImageBankRow

    expect(imageBankDisplayUrl(row)).toBe(row.thumb_url)

    const pick = toProductPick(row)
    expect(pick.image_url).toBe(row.image_url)
    expect(pick.thumb_url).toBe(row.thumb_url)
  })
})
