import { describe, expect, it } from "vitest"

import {
  CACHE_POLICY,
  CACHE_POLICY_ROUTES,
  getCachePolicyForRoute,
  type CachePolicyClass,
} from "@/lib/server/cache-policy"

describe("cache policy map", () => {
  it("documents the three Phase 2 cache classes", () => {
    expect(Object.keys(CACHE_POLICY)).toEqual([
      "private_no_store",
      "public_short_cache",
      "client_session_cache_only",
    ])
    expect(CACHE_POLICY.private_no_store.description).toContain("Never cache")
    expect(CACHE_POLICY.public_short_cache.description).toContain("global")
    expect(CACHE_POLICY.client_session_cache_only.description).toContain("Memory-only")
  })

  it("classifies private SaaS data as no-store", () => {
    const privateTypes = [
      "auth",
      "baskets",
      "basket_items",
      "flyers_create_save_render",
      "inventory",
      "library_uploads_deletes",
      "credits",
      "billing",
      "store_profile",
      "user_specific",
    ]

    expect(CACHE_POLICY.private_no_store.dataTypes).toEqual(expect.arrayContaining(privateTypes))
  })

  it("classifies public catalog metadata separately from user-owned searches", () => {
    expect(CACHE_POLICY.public_short_cache.dataTypes).toEqual(
      expect.arrayContaining([
        "public_template_metadata",
        "template_previews",
        "public_image_bank_facets",
        "non_user_specific_catalog_metadata",
      ])
    )
    expect(CACHE_POLICY.client_session_cache_only.dataTypes).toEqual(
      expect.arrayContaining([
        "owner_library_search",
        "basket_product_lookup",
        "inventory_search",
        "recently_used_products",
        "selected_basket_lookup",
      ])
    )
  })

  it("keeps known private routes out of the public short-cache class", () => {
    const privateRoutes = [
      "/api/baskets",
      "/api/baskets/[id]",
      "/api/flyers/create",
      "/api/flyers/[id]/render",
      "/api/inventory/bulk-insert",
      "/api/credits/check",
      "/api/auth/callback",
      "/api/image-bank/library",
    ]

    for (const route of privateRoutes) {
      expect(getCachePolicyForRoute(route)).toBe("private_no_store")
    }
  })

  it("marks only proven public/global routes as public short cache", () => {
    const publicRoutes = CACHE_POLICY_ROUTES.filter((entry) => entry.policy === "public_short_cache")

    expect(publicRoutes.map((entry) => entry.route)).toEqual(
      expect.arrayContaining(["/templates/hero/*", "/api/templates/public"])
    )
    expect(publicRoutes.map((entry) => entry.route)).not.toContain("/api/image-bank/search")
    expect(publicRoutes.map((entry) => entry.route)).not.toContain("/api/image-bank/facets")
  })

  it("falls back to client-session cache only for repeated private search surfaces", () => {
    const clientOnly: CachePolicyClass = "client_session_cache_only"

    expect(getCachePolicyForRoute("client:product-lookup/search")).toBe(clientOnly)
    expect(getCachePolicyForRoute("client:image-bank/facets")).toBe(clientOnly)
    expect(getCachePolicyForRoute("client:basket/product-search")).toBe(clientOnly)
  })
})
