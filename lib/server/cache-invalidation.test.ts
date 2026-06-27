import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  IMAGE_LIBRARY_CACHE_PATTERN,
  PUBLIC_TEMPLATES_CACHE_KEY,
  imageLibraryCacheKey,
} from "@/lib/server/cache-keys"
import {
  invalidateAllImageLibraryCaches,
  invalidateImageLibraryCacheForUser,
  invalidateTemplateCaches,
} from "@/lib/server/cache-invalidation"
import { delJsonCache, delJsonCacheByPattern } from "@/lib/server/redis-cache"

vi.mock("@/lib/server/redis-cache", () => ({
  delJsonCache: vi.fn(async () => true),
  delJsonCacheByPattern: vi.fn(async () => true),
}))

describe("server cache invalidation helpers", () => {
  beforeEach(() => {
    vi.mocked(delJsonCache).mockClear()
    vi.mocked(delJsonCacheByPattern).mockClear()
  })

  it("invalidates a user's derived image library cache", async () => {
    await invalidateImageLibraryCacheForUser("user-1")

    expect(delJsonCache).toHaveBeenCalledWith(imageLibraryCacheKey("user-1"))
  })

  it("invalidates the public templates cache", async () => {
    await invalidateTemplateCaches()

    expect(delJsonCache).toHaveBeenCalledWith(PUBLIC_TEMPLATES_CACHE_KEY)
  })

  it("invalidates all user image-library cache entries by namespace", async () => {
    await invalidateAllImageLibraryCaches()

    expect(delJsonCacheByPattern).toHaveBeenCalledWith(IMAGE_LIBRARY_CACHE_PATTERN)
  })
})
