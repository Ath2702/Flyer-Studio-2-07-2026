import {
  IMAGE_LIBRARY_CACHE_PATTERN,
  PUBLIC_TEMPLATES_CACHE_KEY,
  imageLibraryCacheKey,
} from "@/lib/server/cache-keys"
import { delJsonCache, delJsonCacheByPattern } from "@/lib/server/redis-cache"

export async function invalidateImageLibraryCacheForUser(userId: string | null | undefined): Promise<void> {
  const cleanUserId = userId?.trim()
  if (!cleanUserId) return
  await delJsonCache(imageLibraryCacheKey(cleanUserId))
}

export async function invalidateTemplateCaches(): Promise<void> {
  await delJsonCache(PUBLIC_TEMPLATES_CACHE_KEY)
}

export async function invalidateAllImageLibraryCaches(): Promise<void> {
  await delJsonCacheByPattern(IMAGE_LIBRARY_CACHE_PATTERN)
}
