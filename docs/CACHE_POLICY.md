# Cache Policy Matrix

Cache policy for Alphenta Flyer Studio. Shared/public caching is allowed only for data proven to be global and non-user-specific. Store-owned, auth, billing, credit, and mutation data must stay no-store.

| Route/data type | Cache policy | Reason | Invalidation rule | Risk level |
|---|---|---|---|---|
| `/api/auth/*`, `/auth/callback` | `private_no_store` | Auth and session redirects carry login state and must never be stale or shared. | No cache. Session changes are handled by auth provider. | P0 |
| `/api/baskets` | `private_no_store`; client memory cache for list reads | Basket lists are store-owned private data. Memory cache only speeds repeated same-tab basket pickers. | Clear on `basket-changed`, logout, or store profile change. | P0 |
| `/api/baskets/[id]` | `private_no_store`; client memory cache for selected basket reads | Basket details and items are private store data. | Clear on `basket-changed`, logout, or store profile change. | P0 |
| `/api/baskets/[id]/items` | `private_no_store` | Basket item add/remove is a mutation. | Dispatch `basket-changed` after successful mutation. | P0 |
| Basket items | `private_no_store` | User/store-specific product selections, prices, and images. | No shared cache; memory caches clear on basket mutation. | P0 |
| `/api/flyers/create` | `private_no_store` | Creates user-owned flyers and depends on session/store state. | No cache. | P0 |
| `/api/flyers/[id]/render` | `private_no_store` | Renders private flyer content and may include store-owned assets. | No cache. | P0 |
| Flyer save/render data | `private_no_store` | Flyer content is user-owned and can include private copy/assets. | No cache. | P0 |
| `/api/inventory/*`, `/api/inventory/bulk-insert` | `private_no_store` | Inventory belongs to the store owner and may include private pricing. | Dispatch `inventory-products-changed`; clear related client search cache. | P0 |
| Inventory search | `client_session_cache_only` | Repeated owner-scoped search can be cached only in memory. | Clear on inventory mutation, logout, or store profile change. | P0 |
| `/api/credits/check`, `/api/credits/use` | `private_no_store` | Credit balance and consumption must be fresh and billing-safe. | No cache. | P0 |
| Billing/entitlements | `private_no_store` | Subscription and entitlement state must not go stale across users. | Existing billing entitlement change events update client state; no shared cache. | P0 |
| Store profile | `private_no_store` | Store identity, branding, address, and owner settings are private. | Clear client query cache on `store-profile-changed`. | P0 |
| `/api/image-bank/library` | `private_no_store`; client memory cache for current tab | Derived from the current user's basket history. | Clear on `basket-changed`, `library-changed`, logout, or store profile change. | P0 |
| Owner library search | `client_session_cache_only` | Search results can include user uploads/private history. | Clear on `library-changed`, `local-images-changed`, logout, or store profile change. | P0 |
| `/api/image-bank/search` | `private_no_store` response; client memory cache | Route can expose upload-source rows and uses cookie-bound Supabase client, so it is not safe for public cache. | Clear `/api/image-bank` client cache on library/local-image/inventory changes and logout/store change. | P1 |
| `/api/image-bank/facets` | `private_no_store` response; client memory cache | Facets are not yet proven system-only because `image_bank` can include user-contributed rows. | Clear `/api/image-bank` client cache on library/local-image/inventory changes and logout/store change. | P1 |
| Product lookup search | `client_session_cache_only` | Repeated lookup is safe only in same-tab memory because query context may be user/store scoped. | 2 minute TTL, in-flight dedupe, prefix invalidation, clear on logout/store change. | P1 |
| Basket product lookup | `client_session_cache_only` | Basket editor autocomplete should be fast but must not persist private query data. | Clear on basket/library/inventory changes and logout/store change. | P1 |
| Recently used products | `client_session_cache_only` | Recently used products are user behavior/private workflow state. | Clear on `basket-changed`, logout, or store profile change. | P1 |
| Selected basket lookup | `client_session_cache_only` | Selected basket details are current-user data. | Clear on `basket-changed`, logout, or store profile change. | P0 |
| Supabase template rows | `client_session_cache_only` plus existing localStorage catalog cache | Template metadata is public when published, but current client fetch is Supabase/browser based. Keep shared HTTP cache out until a public route exists. | In-flight dedupe and 2 minute memory cache; existing `templates-changed` refreshes UI. | P2 |
| Public template metadata | `public_short_cache` when served by proven public route | Global published template rows can use short public cache once endpoint has no session/cookie dependency. | TTL: browser 60s, CDN 300s, SWR 600s. Invalidate by deploy/content publish. | P2 |
| `/templates/hero/*` template preview assets | `public_short_cache` static asset header | Bundled public preview images contain no user data. | TTL: browser 300s, CDN 3600s, SWR 86400s. Invalidate by deploy/file rename. | P2 |
| Template previews | `public_short_cache` only for bundled/public assets | Preview images are public catalog assets when shipped in `/public`. | File path/version change or deploy. | P2 |
| Non-user-specific catalog metadata | `public_short_cache` only after proof | Can be public cached if the query excludes user/session rows. | Content publish/deploy invalidation. | P2 |
| `/api/remove-bg` | `private_no_store` | Paid operation with private upload/storage path. | No cache. | P0 |
| `/api/generate-template` | `private_no_store` | AI generation depends on credits, auth, and store ownership. | No cache. | P0 |
| `/api/templates/palette-from-hero` | `private_no_store` | Admin/user-authorized mutation of template palette data. | No cache. | P0 |
| `/api/match-images` | `private_no_store` | Authenticated matching endpoint; may use owner-provided product context. | No cache. | P0 |
| `/api/pos/v1/products` | `private_no_store` | Per-store POS ingestion endpoint. | No cache. | P0 |

## Policy Classes

| Policy | Cache-Control | Allowed storage | Notes |
|---|---|---|---|
| `private_no_store` | `no-store, no-cache, must-revalidate, proxy-revalidate` plus `Pragma: no-cache` and `Expires: 0` | None | Required for auth, billing, credits, baskets, flyers, inventory, store profile, and mutations. |
| `public_short_cache` | JSON: `public, max-age=60, s-maxage=300, stale-while-revalidate=600`; assets: `public, max-age=300, s-maxage=3600, stale-while-revalidate=86400` | Browser/CDN only for proven public data | Must never be used on user/session/cookie-dependent routes. |
| `client_session_cache_only` | Server response remains no-store | In-memory `Map` only | No localStorage persistence for private query data. Clears on logout/store change and relevant mutation events. |
