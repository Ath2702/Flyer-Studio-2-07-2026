import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  buildQueryCacheKey,
  cachedQuery,
  clearQueryCache,
  invalidateQueryCache,
} from "@/lib/client/query-cache"

describe("client query cache", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    clearQueryCache()
  })

  it("returns cached responses within the TTL", async () => {
    const loader = vi.fn(async () => ({ value: Math.random() }))
    const key = buildQueryCacheKey({ route: "/api/image-bank/search", query: "amul", category: "dairy", page: 0 })

    const first = await cachedQuery(key, loader, { ttlMs: 120_000 })
    const second = await cachedQuery(key, loader, { ttlMs: 120_000 })

    expect(second).toBe(first)
    expect(loader).toHaveBeenCalledTimes(1)
  })

  it("dedupes in-flight requests for the same key", async () => {
    const loader = vi.fn(
      () => new Promise<{ value: string }>((resolve) => setTimeout(() => resolve({ value: "done" }), 50))
    )
    const key = buildQueryCacheKey({ route: "/api/image-bank/search", query: "tea", category: "snacks", page: 1 })

    const first = cachedQuery(key, loader)
    const second = cachedQuery(key, loader)

    expect(first).toBe(second)
    await vi.advanceTimersByTimeAsync(50)
    await expect(first).resolves.toEqual({ value: "done" })
    expect(loader).toHaveBeenCalledTimes(1)
  })

  it("expires entries after the TTL", async () => {
    let calls = 0
    const loader = vi.fn(async () => {
      calls += 1
      return { call: calls }
    })
    const key = buildQueryCacheKey({ route: "/api/image-bank/search", query: "rice" })

    await expect(cachedQuery(key, loader, { ttlMs: 1_000 })).resolves.toEqual({ call: 1 })
    vi.advanceTimersByTime(1_001)
    await expect(cachedQuery(key, loader, { ttlMs: 1_000 })).resolves.toEqual({ call: 2 })
    expect(loader).toHaveBeenCalledTimes(2)
  })

  it("invalidates cache entries by prefix", async () => {
    let calls = 0
    const loader = vi.fn(async () => {
      calls += 1
      return { call: calls }
    })
    const searchKey = buildQueryCacheKey({ route: "/api/image-bank/search", query: "milk" })
    const facetsKey = buildQueryCacheKey({ route: "/api/image-bank/facets" })

    await cachedQuery(searchKey, loader)
    await cachedQuery(facetsKey, loader)
    invalidateQueryCache("/api/image-bank/search")

    await cachedQuery(searchKey, loader)
    await cachedQuery(facetsKey, loader)

    expect(loader).toHaveBeenCalledTimes(3)
  })

  it("clearAll clears cached responses and in-flight requests", async () => {
    const slowLoader = vi.fn(
      () => new Promise<{ value: string }>((resolve) => setTimeout(() => resolve({ value: "slow" }), 50))
    )
    const key = buildQueryCacheKey({ route: "/api/image-bank/search", query: "atta", storeId: "store-a" })

    const first = cachedQuery(key, slowLoader)
    clearQueryCache()
    const second = cachedQuery(key, slowLoader)

    expect(second).not.toBe(first)
    expect(slowLoader).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(50)
    await expect(second).resolves.toEqual({ value: "slow" })

    clearQueryCache()
    const third = cachedQuery(key, slowLoader)
    await vi.advanceTimersByTimeAsync(50)
    await expect(third).resolves.toEqual({ value: "slow" })
    expect(slowLoader).toHaveBeenCalledTimes(3)
  })

  it("does not collide across store-specific keys", () => {
    const first = buildQueryCacheKey({ route: "/api/baskets", query: "milk", storeId: "store-a" })
    const second = buildQueryCacheKey({ route: "/api/baskets", query: "milk", storeId: "store-b" })

    expect(first).not.toBe(second)
    expect(first).toContain("store-a")
    expect(second).toContain("store-b")
  })

  it("limits the cache to the configured maximum entries", async () => {
    const loader = vi.fn(async (value: number) => value)

    for (let index = 0; index < 3; index += 1) {
      await cachedQuery(`route:${index}`, () => loader(index), { maxEntries: 2 })
    }

    await cachedQuery("route:0", () => loader(0), { maxEntries: 2 })
    expect(loader).toHaveBeenCalledTimes(4)
  })
})
