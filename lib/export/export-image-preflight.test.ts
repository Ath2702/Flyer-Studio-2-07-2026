import { describe, expect, it } from "vitest"

import {
  buildExportImagePreflightReport,
  classifyExportImageUrl,
  collectExportImageUrls,
  isDataUrl,
  isLikelyPublicAssetUrl,
  redactExportImageUrl,
  isSameOriginUrl,
  type ExportImageRisk,
} from "@/lib/export/export-image-preflight"
import type { FlyerZones, Product, ProductState } from "@/lib/types"

function expectRisk(url: string, risk: ExportImageRisk) {
  expect(classifyExportImageUrl(url).risk).toBe(risk)
}

describe("export image preflight URL classification", () => {
  it("classifies bundled template hero assets as public_safe and same_origin", () => {
    const result = classifyExportImageUrl("/templates/hero/weekend-big-deals.png")

    expect(result.risk).toBe("public_safe")
    expect(result.flags).toEqual(expect.arrayContaining(["public_safe", "same_origin"]))
    expect(isLikelyPublicAssetUrl(result.normalizedUrl)).toBe(true)
    expect(isSameOriginUrl(result.normalizedUrl)).toBe(true)
  })

  it("classifies data URLs as data_url", () => {
    const dataUrl = "data:image/png;base64,AAAA"

    expectRisk(dataUrl, "data_url")
    expect(isDataUrl(dataUrl)).toBe(true)
  })

  it("classifies external URLs as external with cors_risk", () => {
    const result = classifyExportImageUrl("https://example-cdn.test/product.png")

    expect(result.risk).toBe("external")
    expect(result.flags).toEqual(expect.arrayContaining(["external", "cors_risk"]))
  })

  it("classifies empty or missing URLs as missing", () => {
    expectRisk("", "missing")
    expectRisk("   ", "missing")
  })

  it("classifies Supabase public storage URLs as public_safe only for clearly public paths", () => {
    const publicUrl =
      "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/public/header-images/weekend-big-deals.png"
    const result = classifyExportImageUrl(publicUrl)

    expect(result.risk).toBe("public_safe")
    expect(result.flags).toEqual(expect.arrayContaining(["public_safe", "external"]))
    expect(isLikelyPublicAssetUrl(publicUrl)).toBe(true)
  })

  it("classifies Supabase signed, private, or unknown storage URLs as private_or_unknown", () => {
    expectRisk(
      "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/sign/header-images/weekend-big-deals.png?token=secret",
      "private_or_unknown"
    )
    expectRisk(
      "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/authenticated/owner-uploads/store-1/logo.png",
      "private_or_unknown"
    )
    expectRisk(
      "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/public/owner-uploads/store-1/logo.png",
      "private_or_unknown"
    )
    expectRisk(
      "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/public/store-uploads/rmbg/user-1/item.png",
      "private_or_unknown"
    )
    expectRisk(
      "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/public/image-bank/uploads/user-1/item.png",
      "private_or_unknown"
    )
  })

  it("keeps image-bank public safety conservative until rows use system thumbnail paths", () => {
    const publicSystemThumb =
      "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/public/image-bank/system/thumbs/amul-milk-a1b2c3d4.webp"
    const publicOriginal =
      "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/public/image-bank/system/amul-milk.png"

    expectRisk(publicSystemThumb, "public_safe")
    expectRisk(publicOriginal, "public_safe")
    expect(isLikelyPublicAssetUrl("https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/public/image-bank/private/user-1/item.png")).toBe(false)
  })

  it("redacts private or tokenized image URLs for diagnostics", () => {
    const redacted = redactExportImageUrl(
      "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/sign/store-uploads/user-1/logo.png?token=secret"
    )

    expect(redacted).toContain("/storage/v1/object/sign/[redacted]")
    expect(redacted).not.toContain("user-1")
    expect(redacted).not.toContain("secret")
  })
})

describe("export image preflight report", () => {
  it("counts risks and flags risky export URLs", () => {
    const report = buildExportImagePreflightReport([
      "/templates/hero/weekend-big-deals.png",
      "data:image/png;base64,AAAA",
      "https://example-cdn.test/product.png",
      "",
      "https://ktlosjkidtwypppohiuf.supabase.co/storage/v1/object/sign/owner-uploads/store-1/logo.png?token=secret",
      "/templates/hero/weekend-big-deals.png",
    ])

    expect(report.total).toBe(5)
    expect(report.counts).toMatchObject({
      public_safe: 1,
      data_url: 1,
      external: 1,
      missing: 1,
      private_or_unknown: 1,
    })
    expect(report.risky.length).toBe(3)
    expect(report.hasRisk).toBe(true)
  })

  it("collects image URLs from flyer zones, products, and product state overrides", () => {
    const zones = {
      hero: { backgroundImage: "/templates/hero/weekend-big-deals.png" },
      store_overrides: { logo_url: "data:image/png;base64,LOGO" },
    } as FlyerZones
    const products = [
      { id: "p1", name: "Milk", sale_price: 10, image_url: "/products/milk.png" },
      { id: "p2", name: "Tea", sale_price: 20, image_url: null },
    ] as Product[]
    const productStates = [
      {
        productId: "p1",
        positionIndex: 0,
        custom_image_url: "https://example-cdn.test/milk-custom.png",
        override: { image_url: "https://example-cdn.test/milk-override.png" },
      },
      {
        productId: "p2",
        positionIndex: 1,
        image_url: "/products/tea.png",
        override: {},
      },
    ] as ProductState[]

    expect(collectExportImageUrls({ zones, products, productStates })).toEqual([
      "/templates/hero/weekend-big-deals.png",
      "data:image/png;base64,LOGO",
      "/products/milk.png",
      "/products/tea.png",
      "https://example-cdn.test/milk-custom.png",
      "https://example-cdn.test/milk-override.png",
    ])
  })
})
