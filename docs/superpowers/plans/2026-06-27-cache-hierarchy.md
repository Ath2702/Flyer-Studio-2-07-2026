# Template And Image Cache Hierarchy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove latency from template directory loading, image library rendering, and product-image search by adding client, HTTP, Redis, and database cache layers without weakening privacy boundaries.

**Architecture:** Move public template reads behind a Next.js API route so edge headers and Redis can work. Keep private/user-derived image-library responses no-store, but add Redis cache-aside keyed by user id and invalidate it on basket/library mutations. Add small client request-lifecycle guards for debounced search so stale requests cannot overwrite current UI state.

**Tech Stack:** Next.js App Router, Supabase/Postgres, Vitest, client memory/localStorage cache, Redis via REST-compatible HTTP or optional `ioredis`/`redis` module when installed.

---

### Task 1: Redis Cache Utility

**Files:**
- Create: `lib/server/redis-cache.ts`
- Test: `lib/server/redis-cache.test.ts`

- [x] Write tests for cache hit, miss fallback, TTL set, Redis failure fallback, and namespace invalidation.
- [x] Implement `getJsonCache`, `setJsonCache`, `delJsonCache`, `delJsonCacheByPattern`, and `cacheAsideJson` with `REDIS_URL` plus optional `REDIS_TOKEN` support.
- [x] Ensure failures are logged only outside tests and never block DB fallback.

### Task 2: Public Templates API

**Files:**
- Create: `app/api/templates/public/route.ts`
- Modify: `lib/supabase-templates.ts`
- Test: `app/api/templates/public/route.test.ts`, `lib/supabase-templates.test.ts`

- [x] Write tests proving the route returns `Cache-Control: public, max-age=300, stale-while-revalidate=60`.
- [x] Query only public template rows and only fields needed by the browser, ordered by `sort_order` then `created_at`.
- [x] Wrap route with Redis cache-aside key `templates:public:v1`.
- [x] Update client loader to read a fresh localStorage template cache before fetching and use the API route instead of direct browser Supabase queries.

### Task 3: Image Library Cache-Aside

**Files:**
- Modify: `app/api/image-bank/library/route.ts`
- Modify: `app/api/baskets/route.ts`
- Modify: `app/api/baskets/[id]/route.ts`
- Modify: `app/api/baskets/[id]/items/route.ts`
- Test: `app/api/image-bank/library/route.test.ts`

- [x] Write tests proving repeat library reads use Redis and retain no-store headers.
- [x] Cache successful per-user library JSON at key `image-library:user:{userId}:v1` for 3600 seconds.
- [x] Invalidate the user's image-library key after basket create/update/delete/item mutation routes.

### Task 4: Search Request Lifecycle

**Files:**
- Modify: `components/product-lookup/ProductLookupDialog.tsx`
- Modify: `components/baskets/ProductNameAutocomplete.tsx`
- Test: existing component tests where feasible.

- [x] Make basket autocomplete debounce exactly 300ms.
- [x] Add request id guards so aborted or stale searches cannot clear loading or overwrite fresher results.
- [x] Preserve existing skeleton/spinner states.

### Task 5: HTTP Static Asset Cache

**Files:**
- Modify: `next.config.mjs`
- Modify: `lib/server/cache-control.ts`
- Test: `tests/static-cache-config.test.ts`, `lib/server/cache-control.test.ts`

- [x] Add immutable static asset headers for `/templates/hero/:path*`, `/templates/previews/:path*`, and safe image-bank thumbnail paths.
- [x] Keep dynamic API routes out of public static caching.

### Task 6: Database Migration

**Files:**
- Create: `supabase/migrations/20260627010000_cache_hierarchy_search_indexes.sql`
- Test: `lib/product-catalog-migration.test.ts`

- [x] Add idempotent indexes for template public ordering and image-bank search/filter columns.
- [x] Add Postgres notify triggers on `templates`, `image_bank`, and `my_library_images` for external cache invalidation workers.

### Task 7: Verification And Progress

**Files:**
- Modify: `PROGRESS.md`

- [x] Run targeted Vitest files for cache, routes, search, and migration assertions.
- [x] Run broader `npm test` if the targeted suite passes quickly.
- [x] Record the completed work in `PROGRESS.md` newest-first.
