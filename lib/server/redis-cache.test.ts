import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  cacheAsideJson,
  delJsonCache,
  delJsonCacheByPattern,
  getJsonCache,
  setJsonCache,
} from "@/lib/server/redis-cache"

describe("server redis cache helper", () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    vi.unstubAllGlobals()
    process.env = { ...originalEnv, REDIS_URL: "https://redis.example.test", REDIS_TOKEN: "secret" }
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    process.env = { ...originalEnv }
  })

  it("returns parsed JSON on cache hit", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ result: JSON.stringify({ value: 42 }) }), { status: 200 })
    )
    vi.stubGlobal("fetch", fetchMock)

    await expect(getJsonCache<{ value: number }>("cache:key")).resolves.toEqual({ value: 42 })
    expect(fetchMock).toHaveBeenCalledWith(
      "https://redis.example.test",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer secret" }),
        body: JSON.stringify(["GET", "cache:key"]),
      })
    )
  })

  it("returns null on cache miss", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ result: null }), { status: 200 }))
    )

    await expect(getJsonCache("missing:key")).resolves.toBeNull()
  })

  it("stores JSON with a TTL and deletes keys", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ result: "OK" }), { status: 200 }))
    vi.stubGlobal("fetch", fetchMock)

    await expect(setJsonCache("cache:key", { ok: true }, 3600)).resolves.toBe(true)
    await expect(delJsonCache("cache:key")).resolves.toBe(true)

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://redis.example.test",
      expect.objectContaining({ body: JSON.stringify(["SETEX", "cache:key", 3600, JSON.stringify({ ok: true })]) })
    )
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://redis.example.test",
      expect.objectContaining({ body: JSON.stringify(["DEL", "cache:key"]) })
    )
  })

  it("deletes matching keys by scanning a namespace pattern", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: ["0", ["image-library:user:u1:v1", "image-library:user:u2:v1"]] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: 2 }), { status: 200 }))
    vi.stubGlobal("fetch", fetchMock)

    await expect(delJsonCacheByPattern("image-library:user:*:v1")).resolves.toBe(true)

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://redis.example.test",
      expect.objectContaining({
        body: JSON.stringify(["SCAN", "0", "MATCH", "image-library:user:*:v1", "COUNT", 100]),
      })
    )
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://redis.example.test",
      expect.objectContaining({
        body: JSON.stringify(["DEL", "image-library:user:u1:v1", "image-library:user:u2:v1"]),
      })
    )
  })

  it("uses cache-aside on misses and falls back when redis is unavailable", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: null }), { status: 200 }))
      .mockRejectedValueOnce(new Error("redis down"))
    vi.stubGlobal("fetch", fetchMock)
    const loader = vi.fn(async () => ({ value: "from-db" }))

    await expect(cacheAsideJson("cache:key", 3600, loader)).resolves.toEqual({ value: "from-db" })

    expect(loader).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("returns loader results when no redis endpoint is configured", async () => {
    delete process.env.REDIS_URL
    delete process.env.REDIS_TOKEN
    const loader = vi.fn(async () => ({ value: "db" }))

    await expect(cacheAsideJson("cache:key", 3600, loader)).resolves.toEqual({ value: "db" })
    expect(loader).toHaveBeenCalledTimes(1)
  })
})
