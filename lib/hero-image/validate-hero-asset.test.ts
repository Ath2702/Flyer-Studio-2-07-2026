import { describe, expect, it } from "vitest"

import { validateHeroAsset } from "@/lib/hero-image/validate-hero-asset"

describe("validateHeroAsset", () => {
  it.each([
    [3661, 2059],
    [3840, 2160],
    [1920, 1080],
  ])("accepts %d x %d landscape hero assets", (width, height) => {
    const result = validateHeroAsset({ width, height, mode: "designed_image" })

    expect(result.ok).toBe(true)
    expect(result.severity).toBe("ok")
    expect(result.aspectRatio).toBeCloseTo(width / height, 3)
  })

  it("rejects 4:3 designed hero assets with a 16:9 recommendation", () => {
    const result = validateHeroAsset({ width: 1448, height: 1086, mode: "designed_image" })

    expect(result.ok).toBe(false)
    expect(result.severity).toBe("error")
    expect(result.message).toContain("4:3")
    expect(result.message).toContain("16:9")
    expect(result.recommendations.join(" ")).toContain("3660")
  })

  it("rejects square images", () => {
    const result = validateHeroAsset({ width: 1600, height: 1600, mode: "designed_image" })

    expect(result.ok).toBe(false)
    expect(result.severity).toBe("error")
    expect(result.message).toContain("16:9")
  })

  it("rejects portrait images", () => {
    const result = validateHeroAsset({ width: 1080, height: 1920, mode: "designed_image" })

    expect(result.ok).toBe(false)
    expect(result.severity).toBe("error")
    expect(result.message).toContain("portrait")
  })

  it("warns for 16:9 images below the recommended minimum but above the hard floor", () => {
    const result = validateHeroAsset({ width: 1600, height: 900, mode: "designed_image" })

    expect(result.ok).toBe(true)
    expect(result.severity).toBe("warning")
    expect(result.message).toContain("1920")
  })

  it("fails very low resolution images", () => {
    const result = validateHeroAsset({ width: 1000, height: 562, mode: "designed_image" })

    expect(result.ok).toBe(false)
    expect(result.severity).toBe("error")
    expect(result.message).toContain("too small")
  })

  it("warns for mildly wrong landscape ratios with a 16:9 message", () => {
    const result = validateHeroAsset({ width: 2000, height: 1000, mode: "designed_image" })

    expect(result.ok).toBe(true)
    expect(result.severity).toBe("warning")
    expect(result.message).toContain("16:9")
  })
})
