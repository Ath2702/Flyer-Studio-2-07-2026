import { describe, expect, it } from "vitest"

describe("static public cache config", () => {
  it("immutably caches bundled template preview assets only", async () => {
    const nextConfig = (await import("../next.config.mjs")).default as {
      headers?: () => Promise<Array<{ source: string; headers: Array<{ key: string; value: string }> }>>
    }

    const headers = (await nextConfig.headers?.()) ?? []

    expect(headers).toContainEqual({
      source: "/templates/hero/:path*",
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=31536000, immutable",
        },
      ],
    })
    expect(headers).toContainEqual({
      source: "/templates/previews/:path*",
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=31536000, immutable",
        },
      ],
    })
    expect(headers.map((entry) => entry.source)).not.toContain("/api/image-bank/:path*")
  })

  it("allows the remote image hosts used by template cards", async () => {
    const nextConfig = (await import("../next.config.mjs")).default as {
      images?: { remotePatterns?: Array<{ protocol?: string; hostname?: string }> }
    }

    expect(nextConfig.images?.remotePatterns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ protocol: "https", hostname: "images.unsplash.com" }),
      ])
    )
  })
})
