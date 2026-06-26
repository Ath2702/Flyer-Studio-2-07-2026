import { describe, expect, it } from "vitest"

describe("static public cache config", () => {
  it("short-caches bundled template preview assets only", async () => {
    const nextConfig = (await import("../next.config.mjs")).default as {
      headers?: () => Promise<Array<{ source: string; headers: Array<{ key: string; value: string }> }>>
    }

    const headers = (await nextConfig.headers?.()) ?? []

    expect(headers).toContainEqual({
      source: "/templates/hero/:path*",
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
        },
      ],
    })
    expect(headers.map((entry) => entry.source)).not.toContain("/api/image-bank/:path*")
  })
})
