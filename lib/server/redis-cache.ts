type RedisRestResponse = {
  result?: unknown
  error?: string
}

type RedisCommand = [string, ...Array<string | number>]

function redisRestUrl() {
  const explicit = process.env.REDIS_REST_URL || process.env.UPSTASH_REDIS_REST_URL
  const generic = process.env.REDIS_URL
  const value = explicit || (generic?.startsWith("http://") || generic?.startsWith("https://") ? generic : "")
  return value?.trim().replace(/\/+$/, "") || null
}

function redisRestToken() {
  return (
    process.env.REDIS_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    ""
  ).trim()
}

function shouldLogRedisError() {
  return process.env.NODE_ENV !== "test"
}

function logRedisError(action: string, error: unknown) {
  if (!shouldLogRedisError()) return
  const message = error instanceof Error ? error.message : String(error)
  console.warn(`[redis-cache] ${action} failed: ${message}`)
}

async function sendRedisCommand(command: RedisCommand): Promise<RedisRestResponse | null> {
  const url = redisRestUrl()
  if (!url) return null

  const token = redisRestToken()
  const headers: Record<string, string> = { "Content-Type": "application/json" }
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(command),
  })
  if (!response.ok) {
    throw new Error(`Redis REST ${command[0]} returned ${response.status}`)
  }
  const payload = (await response.json()) as RedisRestResponse
  if (payload.error) throw new Error(payload.error)
  return payload
}

export async function getJsonCache<T>(key: string): Promise<T | null> {
  try {
    const payload = await sendRedisCommand(["GET", key])
    if (!payload || payload.result == null) return null
    if (typeof payload.result !== "string") return payload.result as T
    return JSON.parse(payload.result) as T
  } catch (error) {
    logRedisError(`GET ${key}`, error)
    return null
  }
}

export async function setJsonCache(key: string, value: unknown, ttlSeconds: number): Promise<boolean> {
  const ttl = Math.max(1, Math.floor(ttlSeconds))
  try {
    const payload = await sendRedisCommand(["SETEX", key, ttl, JSON.stringify(value)])
    return Boolean(payload)
  } catch (error) {
    logRedisError(`SETEX ${key}`, error)
    return false
  }
}

export async function delJsonCache(...keys: string[]): Promise<boolean> {
  const cleanKeys = keys.map((key) => key.trim()).filter(Boolean)
  if (cleanKeys.length === 0) return true
  try {
    const payload = await sendRedisCommand(["DEL", ...cleanKeys])
    return Boolean(payload)
  } catch (error) {
    logRedisError(`DEL ${cleanKeys.join(",")}`, error)
    return false
  }
}

export async function delJsonCacheByPattern(pattern: string, scanCount = 100): Promise<boolean> {
  const cleanPattern = pattern.trim()
  if (!cleanPattern) return true

  let cursor = "0"
  let deletedOk = true

  try {
    do {
      const payload = await sendRedisCommand([
        "SCAN",
        cursor,
        "MATCH",
        cleanPattern,
        "COUNT",
        Math.max(1, Math.floor(scanCount)),
      ])
      if (!payload) return false

      const result = payload.result
      if (!Array.isArray(result)) {
        throw new Error("Unexpected SCAN response")
      }

      cursor = String(result[0] ?? "0")
      const keys = Array.isArray(result[1]) ? result[1].map(String).filter(Boolean) : []
      if (keys.length > 0) {
        deletedOk = (await delJsonCache(...keys)) && deletedOk
      }
    } while (cursor !== "0")

    return deletedOk
  } catch (error) {
    logRedisError(`SCAN ${cleanPattern}`, error)
    return false
  }
}

export async function cacheAsideJson<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>
): Promise<T> {
  const cached = await getJsonCache<T>(key)
  if (cached !== null) return cached

  const value = await loader()
  await setJsonCache(key, value, ttlSeconds)
  return value
}
