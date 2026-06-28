# 500-User Plan — Launch Strategy & Roadmap

A living document. The path from **today (1 friendly user)** to **500 paid users**, broken into the actual stages we'll go through. Update the "Last reviewed" line each time you re-read it.

- Last reviewed: 2026-06-28
- Current stage: **Stage 0 — Pre-launch hardening (4-day window)**
- Next milestone: **Wednesday — invite first trial user**
- Updated growth target: **July: 50 users · August: ~150 users (50→100 paid) · September: 400 active.** This is fast — see "Aggressive scale path" below.

---

## The honest baseline (what we have right now)

- **Stack:** Next.js 14.2.35 on Vercel · Supabase Postgres + Auth + Storage · localStorage for client-side editor drafts.
- **Capacity ceiling I've actually verified in the code:** the rate-limit counters live in process memory, so on Vercel they reset per serverless instance — fine for stopping one abusive client, NOT shared across instances. Documented in `lib/server/request-guards.ts`.
- **Caching:** Redis cache-aside code is built but **dormant** (no `REDIS_REST_URL` env var set). The app reads Supabase live every request. Templates + inventory are kept in localStorage on the client (already fast for one user, doesn't help server load).
- **What's truly missing:** error tracking (Sentry), automated backups, a structured feedback channel, real load measurement, and a shared rate limiter.

This is a normal early-stage state. **None of it blocks a 50-user trial.** It will start to matter around 200+ active users.

---

## Stage 0 — Pre-launch hardening (today → Wednesday, ~4 days)

Goal: ship Wednesday without surprises. Single user already onboarded for feedback.

### Must-do before Wednesday
- [x] **Sentry free tier** for production errors. Wired production-only `@sentry/nextjs`; deployment still needs `NEXT_PUBLIC_SENTRY_DSN` and optional `SENTRY_AUTH_TOKEN`.
- [ ] **Supabase: enable daily backup** in the dashboard (Pro plan gives this; on Free, do a manual `pg_dump` export the day before launch and store it locally). Exact path: Supabase Dashboard -> Project Settings -> Backups -> confirm daily backups are enabled for the production project.
- [x] **Shared rate limiter** using Supabase `rate_limit_events` + `rate_limit_check()` RPC, with in-memory fallback on RPC failure/timeout. No Redis.
- [ ] **One feedback channel** — a single Google Form or Tally link pinned in the app footer ("Send feedback"). Otherwise feedback scatters across WhatsApp, SMS, calls and you lose half of it.
- [ ] **Deploy a Vercel "preview" branch separate from main** so the trial user never sees mid-fix code. Promote to production only after smoke-testing on preview.
- [ ] **Resolve the 5 bug/UX fixes Codex is finishing** (color pipeline, blue product label, badge position, template load-more + Marathi preview, chevron crop / Custom price tag).

### Should-do (worth the time if you have it)
- [ ] **Smoke-test checklist** (5 minutes per deploy): sign up → create flyer from template → load basket → switch to Marathi → export PNG → WhatsApp share. If any step breaks, don't promote.
- [x] **Keep Redis/cache-hardening dormant**: no Redis env vars and no production route imports from the Redis cache-aside/invalidation files. The files remain for the August cache pass.
- [x] **Add a maintenance banner toggle** (`MAINTENANCE_BANNER`). If something breaks in production, you can warn users in 30 seconds without a redeploy.
- [x] **Add a simple `/status` page** backed by `/api/health`, cached for 30 seconds.

### Skip for now (don't do this yet)
- ❌ Enabling Redis-backed rate limiting or cache — Supabase-backed rate limiting is enough for this launch window.
- ❌ Enabling the Redis cache layer — no real traffic to cache yet; turning it on adds a moving part with no measurable gain.
- ❌ API gateway (Kong/Envoy/Apigee) — wrong tool for a single Next.js app.
- ❌ Microservices split — wrong scale problem.

---

## Stage 1 — First 50-user trial cohort (Wednesday → week 4)

Goal: gather signal, not perfection. 50 trial slots, 3-day rotations = ~5-10 users active at any given moment, ~20 in the worst case if they all log in together. **Comfortably within Vercel Pro + Supabase Pro free quotas.**

### Capacity math (so we're not guessing)
- 50 users × 3-day trial = ~150 user-days per month
- Realistic active concurrency: 5-10 normal, 20 peak
- Per active user: ~5-20 Supabase reads/min while editing
- Expected peak load: ~400 req/min — **well inside Supabase Pro defaults**

### Track these numbers every week
| Metric | Target | Where to check |
|---|---|---|
| P95 page load (Templates) | < 2.5 s | Vercel Speed Insights |
| P95 API response time | < 800 ms | Vercel Functions tab |
| Supabase DB compute % | < 40 % daily avg | Supabase dashboard |
| Sentry error rate | < 1 % of sessions | Sentry dashboard |
| Trial → paid conversion | baseline (record it) | Manual count from form |
| Top 3 bugs/asks | rotate weekly | Pinned feedback form |

### Stage 1 triggers (do this when X happens)
- 🟡 **Supabase compute > 60% for 3 days straight** → enable the dormant Redis cache (set `REDIS_REST_URL` + `REDIS_TOKEN`; the code is already there).
- 🟡 **Same bug reported 3+ times** → fix this week, not "later."
- 🔴 **Any data-loss bug** → drop everything, hotfix, manual outreach to affected users.
- 🟢 **Trial conversion > 25%** → start Stage 2 prep.

---

## Stage 2 — Growing to 200 active users (month 2-3)

Most things you'd worry about scale-wise actually kick in here, not at 50.

### What to add
1. **Shared rate limiter** — move from in-memory to Supabase table or Upstash Redis. Pattern is documented in `lib/server/request-guards.ts`'s comment.
2. **Turn on Redis cache for hot paths** — image-bank/library, image-bank/search, public templates. The cache-aside code already exists; just needs env vars and one week of monitoring before/after.
3. **CDN cache for static template hero images** — already partially set up via `next.config.mjs` `images.remotePatterns`. Audit which images are getting optimized vs. shipped raw.
4. **Database indexes** — check Supabase advisor weekly for missing indexes. Add as needed.
5. **A real status page** (statuspage.io free tier, or a simple `/status` page). When things break, users having a place to look is worth 100 angry messages.

### Don't add yet
- ❌ Microservices.
- ❌ Multi-region deployment.
- ❌ Anything that touches the `flyers` / `baskets` schema unless you've thought about migration.

---

## Aggressive scale path — 1 → 50 → 100 → 400 in 8 weeks

Updated 2026-06-27 to match a realistic real-client growth curve. Each block lists
the **smallest set of changes** that has to be in place BEFORE that user count,
plus the trigger that proves you actually need it.

### Now → Wednesday (1 friendly user)
Do the Stage 0 list above. Nothing more. Anything beyond that is premature.

### Wednesday → end of July (target: 50 active users)
Add only these, in this order:
1. **Sentry production wiring** + a Slack/email alert on `> 5 errors/min`.
2. **Vercel Speed Insights + Web Vitals** enabled (one-click). Without this you can't tell whether things are getting slower week-over-week.
3. **Supabase Pro + automated daily backup verified** (do one restore drill on a scratch project before launch — a backup you've never restored isn't a backup).
4. **Migrate rate limiter to a shared store NOW, not later.** The current in-memory limiter is fine at 1 user but breaks correctness across Vercel instances as soon as you have parallel cold starts. Implement once, forget. Cheapest path: Supabase `rate_limit_events` table with an RPC that does the `INSERT ... ON CONFLICT` window-counter (no Redis needed yet).
5. **One feedback channel** (single Google Form pinned in footer).
6. **A simple `/status` page** with manually-toggled banner. Saves dozens of support messages the first time something breaks.

Expected load at 50 users (3-day rotation): ~5-15 concurrent peaks, ~600 req/min worst case. Well within Supabase Pro defaults — but instrument it now so you SEE the trend, not feel it.

### End of July → end of August (target: 100 → 200 active)
This is when caching stops being optional. Triggers to watch (any one of these = act):
- Supabase DB compute averaging > 50 % for a week
- P95 API latency > 1 s on `image-bank/library`, `image-bank/search`, or template fetch
- DB connections trending toward Supabase Pro's pool limit

Do these, in this order:
1. **Enable Upstash Redis (free tier, ~10k req/day → cheap paid as needed) and turn on the dormant cache-aside code** for: `image-bank/library` (per-user 5-min TTL), `image-bank/search` (query+filters 1-min TTL), public templates list (10-min TTL with `templates-changed` invalidation). The code is already there in `lib/server/redis-cache.ts`, `lib/server/cache-keys.ts`, `lib/server/cache-invalidation.ts` — it just needs env vars + the existing routes wired up.
2. **Audit Supabase indexes** weekly via the dashboard advisor. Add any flagged missing index. This is free performance.
3. **Move heavy operations off the request path** — flyer export rendering, hero palette extraction (when called manually) — into background jobs (Supabase Edge Functions + cron, or a small worker on Vercel Cron). Anything routinely > 2 s should not run in the request path.
4. **Image optimization audit** — confirm Next/Image `unoptimized` is OFF on every hero/preview image whose source domain is in `next.config.mjs` `images.remotePatterns`. Each unoptimized full-res hero shipped on a Vercel grid is a measurable bandwidth + load hit at this scale.
5. **Storage CDN headers** — set `cache-control: public, max-age=31536000, immutable` on Supabase Storage objects that don't change after upload (hero images, exported flyers). One-line fix per upload path; massive bandwidth savings.

Expected load at 200 active: ~30-60 concurrent peaks, ~3-5 k req/min if catalogs flush. Caching keeps Supabase compute flat instead of climbing linearly.

### End of August → September (target: 300 → 400 active)
This is where individual hot endpoints start to dominate. Triggers:
- Any endpoint's P95 > 1.5 s on Vercel Functions tab
- Supabase pool saturation (> 80 % connections in use during peaks)
- Bandwidth on Vercel approaching plan limit

Do these:
1. **Database read replicas** if Supabase compute pegs even with caching active. Available on Supabase Team plan; route read-only paths (template listing, image-bank reads) to the replica.
2. **Vercel Pro → check if Edge Functions help** for hot read endpoints (Edge has lower cold-start cost but no Node.js APIs). Profile before migrating — don't migrate everything.
3. **Asset CDN in front of Supabase Storage** — Cloudflare R2 or Vercel Blob mirrored from Storage on first read. Cuts Supabase bandwidth + makes flyer exports load globally.
4. **Background image-bank ingest** — when admins add new product images, run image-bank-thumbnail / palette work async via a queue (BullMQ on Upstash Redis), not in the upload request.
5. **Real load test** — k6 or Artillery script simulating 400 concurrent users hitting Templates + Editor open + Save flyer. Run it ONCE in staging before promoting any week's changes. This is the single biggest "did we actually scale?" check.

### Hard constraints regardless of stage
- ❌ Don't add Kong/Envoy/Apigee — wrong tool for a single Next.js app. Vercel's edge is your gateway.
- ❌ Don't split into microservices through 500 users. One Next.js app + Supabase is the cheapest correct architecture at this scale.
- ❌ Don't self-host Postgres/Redis until managed services genuinely cost more than your time to operate them. That cross-over point is well past 500 users.

### What to monitor each week (sets the trigger for the next stage)
| Signal | Where | Threshold to act |
|---|---|---|
| Supabase DB compute % | Supabase dashboard | > 50 % avg for a week → enable cache |
| Pool connection usage | Supabase dashboard | > 80 % peaks → read replica |
| P95 API latency | Vercel Functions | > 1 s on any hot route → profile + fix |
| Bandwidth | Vercel + Supabase | > 60 % of plan → CDN/asset audit |
| Sentry errors/min | Sentry dashboard | > 5/min for 10 min → page on-call |
| Cold start time | Vercel Functions | > 2 s on hot routes → Edge runtime |

## Stage 3 — Scaling to 500 active users (month 4+)

This is where the API-gateway / heavy-cache hierarchy conversations from those reels start to actually matter — but only for **specific bottlenecks**, not as a religion.

### Likely needs (in priority order)
1. **Supabase Pro → Team plan** for higher concurrency, larger DB compute, and more bandwidth.
2. **Real Redis** (Upstash paid tier or Vercel KV) for cache + rate limiting + session.
3. **Background job queue** for heavy work (image processing, exports, AI palette generation) — currently everything runs in the request path. At scale, anything > 2 s should move to a queue (BullMQ on Redis, or Supabase Edge Functions + cron).
4. **DB read replicas** if Supabase compute pegs even after caching.
5. **Asset CDN** with proper cache-control headers for hero images, product images, exported flyers (likely Cloudflare R2 or Vercel Blob in front of Supabase Storage).
6. **API gateway** *only if* you've split into multiple services — at this stage with one Next.js app, Vercel's edge is still doing this job for free.

### Definitely don't add at 500 users
- ❌ Kubernetes / self-hosting. Vercel + Supabase managed services are still cheaper than your time.
- ❌ Custom auth. Keep Supabase Auth.
- ❌ A separate "ML team" / fancy AI pipelines for things deterministic code can do (already learned this lesson with the palette engine).

---

## Backup & disaster recovery (regardless of stage)

This is the one area where being lazy costs you customers permanently.

- **Daily Supabase backup** — Supabase Pro plan does this automatically. Verify it's on before launch.
- **Weekly manual export** to local + cloud storage (e.g. `pg_dump | gzip` to S3 or Google Drive). Takes 5 minutes; the day you need it, it's priceless.
- **Document the restore process** — write a 10-line `RESTORE.md` and test it ONCE before launch. A backup you've never restored is not a backup.
- **Storage bucket lifecycle** — never enable "delete after X days" on Supabase Storage; you've been bitten by lost flyer assets before in similar apps.

---

## Cost ceiling estimates (for planning, not gospel)

| Stage | Vercel | Supabase | Sentry | Other | Total/month |
|---|---|---|---|---|---|
| Stage 0 (1 user) | $20 (Pro) | $25 (Pro) | $0 (Free) | $0 | **$45** |
| Stage 1 (50 trial) | $20 | $25 | $0 | $0 | **$45** |
| Stage 2 (200 active) | $20 | $25-$50 | $0-$26 | $10 Upstash | **~$80** |
| Stage 3 (500 active) | $20-$150 | $50-$599 (Team) | $26 | $30+ | **~$200-$800** |

The big jump is Supabase Team plan ($599 ENT/Team tier) when you outgrow Pro. Watch DB compute % and bandwidth in the dashboard — those are the early warning signs.

---

## Decision log (record big choices here as we make them)

- **2026-06-27** — Skipped Kong/Envoy/Apigee gateway: wrong tool at this scale (single Next.js app, Vercel edge already handles routing/TLS/abuse-protection).
- **2026-06-27** — Redis cache stays dormant until traffic justifies it; turning it on with no load would add a moving part with no measurable gain.
- **2026-06-27** — Sticking with Supabase + Vercel managed services; no self-hosting planned through Stage 3.
- **2026-06-28** — Task 1 / Sentry: added `@sentry/nextjs@8.55.2` with production-only DSN gating, 10% traces, 0% replay, and manual Next config wrapping. Deferred replay and source-map upload unless deployment supplies Sentry org/project/token.
- **2026-06-28** — Task 2 / rate limiting: moved shared limiter to Supabase RPC/table with a 180 ms fallback to the existing in-memory limiter. Deliberately deferred Redis/Upstash to August.
- **2026-06-28** — Task 3 / connection hygiene: kept Supabase client usage as-is, parallelized independent body-parse/rate-limit work in hot mutations, and documented the port `6543` Transaction pooler deployment requirement. No ORM or connection library added.
- **2026-06-28** — Task 4 / observability: added JSON-line API logging, `/api/health`, public `/status`, and `MAINTENANCE_BANNER`. Deferred external statuspage.io.
- **2026-06-28** — Task 5 / backups: added manual `pg_dump | gzip` backup script and restore drill doc. Dashboard backup enablement still requires owner verification in Supabase.
- **2026-06-28** — Task 6 / load measurement: added preview-only k6 script and docs. Did not add k6 as an npm dependency.

---

## How to use this doc

1. **Update "Last reviewed" + "Current stage" weekly** (5 min on Sunday).
2. When a metric crosses a trigger (🟡/🔴), open this file and the relevant Stage section.
3. Add new decisions to the Decision log so future-you understands why something is the way it is.
4. **Resist the urge to do Stage 3 work in Stage 0.** Premature optimization is the #1 reason small projects die — every hour spent on "scale prep" instead of "user value" is a bet that doesn't pay until you actually have the users.

The single thing that determines whether you reach 500 users is **not** the architecture — it's whether the first 50 trial users say "this is better than what I had." Build for that first.
