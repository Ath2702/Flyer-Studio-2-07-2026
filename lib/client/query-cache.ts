export const DEFAULT_QUERY_CACHE_TTL_MS = 2 * 60 * 1000
export const DEFAULT_QUERY_CACHE_MAX_ENTRIES = 100

type CacheEntry<T> = {
  value: T
  expiresAt: number
  insertedAt: number
}

export type QueryCacheOptions = {
  ttlMs?: number
  maxEntries?: number
}

export type QueryCacheKeyInput = {
  route: string
  query?: string | number | null
  category?: string | number | null
  page?: string | number | null
  storeId?: string | number | null
  brand?: string | number | null
  source?: string | number | null
  sort?: string | number | null
  limit?: string | number | null
  offset?: string | number | null
}

const cache = new Map<string, CacheEntry<unknown>>()
const inFlight = new Map<string, Promise<unknown>>()
let listenersInstalled = false

function normalizePart(value: string | number | null | undefined, lower = true) {
  if (value == null) return ""
  const text = String(value).trim()
  return lower ? text.toLowerCase() : text
}

function part(name: string, value: string | number | null | undefined, lower = true) {
  const normalized = normalizePart(value, lower)
  return normalized ? `${name}=${encodeURIComponent(normalized)}` : ""
}

export function buildQueryCacheKey(input: QueryCacheKeyInput): string {
  return [
    input.route,
    part("store", input.storeId, false),
    part("query", input.query),
    part("category", input.category),
    part("brand", input.brand),
    part("source", input.source),
    part("sort", input.sort),
    part("page", input.page),
    part("limit", input.limit),
    part("offset", input.offset),
  ]
    .filter(Boolean)
    .join("|")
}

function enforceLimit(maxEntries: number) {
  while (cache.size > maxEntries) {
    const oldest = Array.from(cache.entries()).sort((a, b) => a[1].insertedAt - b[1].insertedAt)[0]?.[0]
    if (!oldest) return
    cache.delete(oldest)
  }
}

function matchesPrefix(key: string, prefix: string) {
  return key === prefix || key.startsWith(prefix)
}

export function invalidateQueryCache(prefix?: string): void {
  if (!prefix) {
    clearQueryCache()
    return
  }

  for (const key of Array.from(cache.keys())) {
    if (matchesPrefix(key, prefix)) cache.delete(key)
  }
  for (const key of Array.from(inFlight.keys())) {
    if (matchesPrefix(key, prefix)) inFlight.delete(key)
  }
}

export function clearQueryCache(): void {
  cache.clear()
  inFlight.clear()
}

export function installQueryCacheEventListeners(): void {
  if (listenersInstalled || typeof window === "undefined") return
  listenersInstalled = true

  window.addEventListener("auth-logout", clearQueryCache)
  window.addEventListener("shelfsnap:logout", clearQueryCache)
  window.addEventListener("store-profile-changed", clearQueryCache)

  window.addEventListener("library-changed", () => invalidateQueryCache("/api/image-bank"))
  window.addEventListener("local-images-changed", () => invalidateQueryCache("/api/image-bank"))
  window.addEventListener("inventory-products-changed", () => invalidateQueryCache("/api/image-bank/search"))
  window.addEventListener("basket-changed", () => {
    invalidateQueryCache("/api/baskets")
    invalidateQueryCache("/api/image-bank/library")
  })
}

export function cachedQuery<T>(
  key: string,
  loader: () => Promise<T>,
  options: QueryCacheOptions = {}
): Promise<T> {
  installQueryCacheEventListeners()

  const now = Date.now()
  const ttlMs = Math.max(0, Math.floor(options.ttlMs ?? DEFAULT_QUERY_CACHE_TTL_MS))
  const maxEntries = Math.max(1, Math.floor(options.maxEntries ?? DEFAULT_QUERY_CACHE_MAX_ENTRIES))
  const existing = cache.get(key) as CacheEntry<T> | undefined

  if (existing && existing.expiresAt > now) {
    return Promise.resolve(existing.value)
  }
  if (existing) cache.delete(key)

  const pending = inFlight.get(key) as Promise<T> | undefined
  if (pending) return pending

  const promise = loader().then((value) => {
    cache.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
      insertedAt: Date.now(),
    })
    enforceLimit(maxEntries)
    return value
  })

  inFlight.set(key, promise)
  promise.then(
    () => {
      if (inFlight.get(key) === promise) inFlight.delete(key)
    },
    () => {
      if (inFlight.get(key) === promise) inFlight.delete(key)
    }
  )
  return promise
}
