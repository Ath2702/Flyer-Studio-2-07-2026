export type CachePolicyClass =
  | "private_no_store"
  | "public_short_cache"
  | "client_session_cache_only"

export type CachePolicyDefinition = {
  description: string
  dataTypes: readonly string[]
}

export type CachePolicyRoute = {
  route: string
  policy: CachePolicyClass
  reason: string
}

export const CACHE_POLICY: Readonly<Record<CachePolicyClass, CachePolicyDefinition>> =
  Object.freeze({
    private_no_store: {
      description:
        "Never cache user, auth, billing, credit, mutation, or store-owned data in the browser, CDN, or any shared proxy.",
      dataTypes: Object.freeze([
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
      ]),
    },
    public_short_cache: {
      description:
        "Short public cache for global catalog metadata/assets only, where every row is non-user-specific and safe for shared caches.",
      dataTypes: Object.freeze([
        "public_template_metadata",
        "template_previews",
        "public_image_bank_facets",
        "non_user_specific_catalog_metadata",
      ]),
    },
    client_session_cache_only: {
      description:
        "Memory-only cache for repeated user-scoped searches. It may speed the current tab, but it must never persist to storage or shared caches.",
      dataTypes: Object.freeze([
        "owner_library_search",
        "basket_product_lookup",
        "inventory_search",
        "recently_used_products",
        "selected_basket_lookup",
      ]),
    },
  })

// Route map for humans and tests. If a route is not proven public/global, keep
// it out of public_short_cache even if it looks like catalog data.
export const CACHE_POLICY_ROUTES: readonly CachePolicyRoute[] = Object.freeze([
  { route: "/api/auth/*", policy: "private_no_store", reason: "Auth and sessions must never become stale." },
  { route: "/auth/callback", policy: "private_no_store", reason: "Session-bearing redirect." },
  { route: "/api/auth/callback", policy: "private_no_store", reason: "Session-bearing redirect alias." },
  { route: "/api/baskets", policy: "private_no_store", reason: "Store-owned basket list and mutations." },
  { route: "/api/baskets/[id]", policy: "private_no_store", reason: "Store-owned basket details and mutations." },
  { route: "/api/baskets/[id]/items", policy: "private_no_store", reason: "Basket item mutation." },
  { route: "/api/flyers/create", policy: "private_no_store", reason: "Flyer mutation." },
  { route: "/api/flyers/[id]/render", policy: "private_no_store", reason: "Private flyer rendering." },
  { route: "/api/inventory/*", policy: "private_no_store", reason: "Owner inventory data." },
  { route: "/api/inventory/bulk-insert", policy: "private_no_store", reason: "Owner inventory import/match." },
  { route: "/api/credits/*", policy: "private_no_store", reason: "Billing/credit state must be fresh." },
  { route: "/api/credits/check", policy: "private_no_store", reason: "User credit balance." },
  { route: "/api/credits/use", policy: "private_no_store", reason: "Credit mutation." },
  { route: "/api/pos/v1/products", policy: "private_no_store", reason: "Per-store POS ingestion." },
  { route: "/api/image-bank/library", policy: "private_no_store", reason: "Derived from the current user's baskets." },
  { route: "/api/image-bank/search", policy: "client_session_cache_only", reason: "Can include user-contributed upload rows." },
  { route: "/api/image-bank/facets", policy: "client_session_cache_only", reason: "Facets are not yet proven system-only." },
  { route: "/api/remove-bg", policy: "private_no_store", reason: "Paid/private upload operation." },
  { route: "/api/generate-template", policy: "private_no_store", reason: "AI generation and credit state." },
  { route: "/api/templates/palette-from-hero", policy: "private_no_store", reason: "Admin/user-authorized template mutation." },
  { route: "/api/match-images", policy: "private_no_store", reason: "Authenticated matching endpoint." },
  { route: "/templates/hero/*", policy: "public_short_cache", reason: "Bundled public template preview assets." },
  { route: "/api/templates/public", policy: "public_short_cache", reason: "Reserved for proven public template metadata." },
  { route: "client:product-lookup/search", policy: "client_session_cache_only", reason: "Repeated lookup in one tab." },
  { route: "client:image-bank/facets", policy: "client_session_cache_only", reason: "Repeated filters in one tab." },
  { route: "client:basket/product-search", policy: "client_session_cache_only", reason: "Basket editor autocomplete." },
  { route: "client:selected-basket", policy: "client_session_cache_only", reason: "Current user's selected basket lookup." },
])

function routeMatches(pattern: string, route: string) {
  if (pattern === route) return true
  if (pattern.endsWith("/*")) {
    const prefix = pattern.slice(0, -1)
    return route.startsWith(prefix)
  }
  return false
}

export function getCachePolicyForRoute(route: string): CachePolicyClass | null {
  return CACHE_POLICY_ROUTES.find((entry) => routeMatches(entry.route, route))?.policy ?? null
}
