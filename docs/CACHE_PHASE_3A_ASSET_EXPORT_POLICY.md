# Cache Phase 3A Asset and Export Policy

Phase 3A adds public asset/cache safety guidance and a conservative export image preflight foundation. It does not change Supabase storage buckets, storage policies, API auth, billing, credits, or the export UI.

## Public Asset Cache Rules

| Asset/data type | Cache rule | Reason | Invalidation rule | Risk |
|---|---|---|---|---|
| Bundled template hero assets under `/templates/hero/*` | Public static cache may be used. Current app header: `public, max-age=300, s-maxage=3600, stale-while-revalidate=86400`. | Files ship with the app and contain no owner/user data. | Rename file or deploy replacement. Prefer versioned filenames for long-lived cache. | Low |
| Future versioned public template previews | Long public cache is allowed only when filenames are immutable/versioned. | Versioned public assets can be CDN cached without stale content risk. | Publish new file path for every content change. | Low |
| Mutable public template previews | Short public cache only. | Reused filenames can show stale preview art after publish. | Keep browser/CDN TTL short or use file rename. | Medium |
| Public system image-bank thumbnails | Public cache is allowed only for the system image-bank bucket/path and non-owner rows. | System catalog images are not private. | Regenerate thumbnail with versioned path or short cache if mutable. | Medium |
| Private owner uploads and library images | No public shared cache. | Uploads can include store-owned/private product or brand imagery. | Same-tab memory cache only; clear after upload/delete/store change/logout. | High |
| Flyer, store, or user-specific generated images | No public shared cache unless separately proven public and safe. | Generated flyer output can contain store identity, prices, and private layout/content. | No shared cache by default. | High |

Versioned public assets can move toward longer CDN TTLs in a later phase. Mutable public assets stay short cached. Anything owner-, flyer-, store-, auth-, billing-, or credit-scoped remains no-store or memory-only.

## Private Image Safety Rules

- Signed Supabase storage URLs are treated as private or unknown.
- Supabase `authenticated` storage URLs are treated as private or unknown.
- Supabase public URLs are considered `public_safe` only for known public buckets such as `header-images`, language-specific header buckets, and system image-bank buckets.
- Buckets or paths with owner/store/user/upload/private hints are not considered public safe.
- Data URLs are not shared-cacheable, but they are acceptable for export because the image bytes are embedded in the document.
- Same-origin URLs are not automatically public safe. They may export successfully, but they must not receive public cache headers unless separately proven global/public.

## Export Image Risk Categories

| Category | Meaning | Export behavior in Phase 3A |
|---|---|---|
| `public_safe` | Known public local asset or known public Supabase bucket/path. | Allowed. No warning unless another flag is risky. |
| `data_url` | Inline `data:image/*` URL. | Allowed. No network/CORS dependency. |
| `same_origin` | Same-origin URL that is not classified public safe. | Allowed. Kept out of public-cache assumptions. |
| `external` | External URL that is not a known public asset. | Non-blocking warning because CORS may affect canvas capture. |
| `private_or_unknown` | Signed/private/unknown Supabase storage URL or unknown storage bucket/path. | Non-blocking warning. Future phases may surface UX guidance. |
| `missing` | Empty or missing URL. | Counted in the report; export is not blocked. |
| `cors_risk` | Secondary flag for URLs likely to need CORS headers for canvas export. | Non-blocking warning. |

## Implemented In This Branch

- Added `lib/export/export-image-preflight.ts`.
- Added URL classification helpers for public, private/unknown, data, same-origin, external, missing, and CORS-risk images.
- Added a report builder that dedupes URLs, counts categories, and identifies risky entries.
- Added collection helpers for flyer/editor state and for the export DOM.
- Added a non-blocking development/test warning in `captureFlyerCanvas` when export DOM images include external/private/unknown/missing/CORS-risk URLs.
- Added tests for local bundled hero assets, data URLs, external CORS risk, missing URLs, Supabase public storage, Supabase signed/private/unknown storage, report counts, and collection behavior.

## Intentionally Not Implemented

- No Supabase bucket, RLS, or storage policy changes.
- No migration changes.
- No public cache headers added to private API routes.
- No export blocking.
- No modal, redesign, or user-facing export warning UI.
- No aggressive pre-fetching or network probing of every export image.
- No background remover work.
- No product card, Product Position, Color System, Hero Palette Engine, or Grid Reset changes.

## Phase 3B Recommendations

| Opportunity | Recommended next step | Priority | Change area |
|---|---|---|---|
| Export image network preflight | Add optional, rate-limited `HEAD` or lightweight image load probes for risky URLs before export. Keep non-blocking until reliability data is known. | P1 | Frontend |
| User-facing export guidance | Add a small existing-status-area warning only when a risky image is likely to fail export. Avoid modal redesign. | P2 | Frontend |
| Versioned template preview storage | Move mutable template preview URLs to immutable/versioned filenames and then apply longer CDN TTLs. | P1 | Supabase/storage + frontend |
| Image-bank thumbnails | Generate normalized public thumbnails for system image-bank rows and keep owner uploads separate. | P1 | Supabase/storage + backend |
| Storage cache metadata audit | Verify deployed Supabase storage/CDN headers for `header-images`, language header buckets, and `image-bank`. | P0 | Supabase/storage |
| Flyer/generated image privacy audit | Confirm generated flyer outputs cannot leak through public buckets unless explicitly intended as public sharing artifacts. | P0 | Backend + Supabase/storage |
| Export observability | Add structured non-PII logging for risk counts, not raw private URLs, once a server-side log path exists. | P2 | Backend |
