# Alphenta Flyer Studio — Full Project Briefing

> Paste this whole file into ChatGPT (or any AI) when asking for help with this project. It contains everything an AI needs to understand the product, codebase, decisions made, and what's still pending.

---

## 1. What This Product Is

**Alphenta Flyer Studio** is a SaaS web app for Indian supermarket owners — kirana stores, hypermarkets, grocery chains — to produce print-ready and WhatsApp-ready promotional flyers in under 5 minutes per flyer. The app is being built as an internal product by Alphenta. Internal codename for the repo: `shelfsnap`. Public name and UI label: `Alphenta Flyer Studio`.

The target user is a non-technical shopkeeper. Their primary pain: spending 30+ minutes in Canva or Photoshop every time they need a weekend sale flyer, retyping product names and prices their POS already has.

**Core value prop:** "Inventory once, flyer in 5 minutes." Owner imports a product CSV (or types products in once), picks a template, adjusts prices/dates/images, downloads PNG for WhatsApp share + PDF for in-store print.

**Competitor reference:** a market flyer editor app. Our differentiation: inventory-first workflow, POS-integrable API, free AI-generated themed templates every week via Gemini, free in-browser background removal (no remove.bg subscription), and **bilingual English + Marathi support** (none of the competitors do this for the Marathi market).

---

## 2. Tech Stack

| Layer | Choice | Reason |
|---|---|---|
| Framework | Next.js 14 (App Router) | Modern React, server components, easy Vercel deploy |
| Language | TypeScript (strict) | Type safety across a complex editor |
| Styling | Tailwind CSS 3.4 | Speed + consistency |
| Component library | shadcn/ui (all 26 components installed) | Radix primitives + Tailwind, copy-paste-able |
| Database / Auth / Storage | Supabase | Free tier, one provider for DB+Auth+Files |
| Forms | react-hook-form + zod | Type-safe validation |
| CSV / Excel | papaparse + xlsx | Standard JS CSV libs |
| Fuzzy product matching | fuse.js | For matching product names to image bank |
| Drag-resize on canvas | react-rnd | Grid edit mode |
| Color pickers | react-colorful | HSL + hex |
| Flyer rendering | html-to-image | DOM → PNG at pixelRatio 3 for print quality |
| PDF export | jspdf | Wraps captured PNG in A4/A5/A3 |
| Icons | lucide-react | Consistent icon set |
| Toasts | sonner | Bottom-right success/error notifications |
| State (editor) | Zustand | Centralized editor state (active tool, selection, undo/redo) |
| AI template generation | Google Gemini API (free tier, 1500 req/day) | Generate new themed templates from a one-line theme prompt |
| Product image generation | Pollinations.ai | Free on-demand product photography by name, no API key |
| Background removal | `@imgly/background-removal` (browser-side) | Free MIT model running in browser, no remove.bg subscription |
| Fonts | Geist Sans (English), Noto Sans Devanagari + Mukta (Marathi, lazy-loaded) | Lazy load Marathi font to keep bundle small |
| Deploy target | Vercel (free tier) | Zero-config for Next.js |

**Total monthly running cost target: ~$1** (just the domain). Everything else uses free tiers or browser-side compute.

---

## 3. Repo Location

Folder: `D:\ALEPHENTA FLYAER WORKS\shelfsnap`

Dev server: `npm run dev` → http://localhost:3010

---

## 4. Architecture Overview

### High-level structure (target after all prompts run)

```
shelfsnap/
├── app/
│   ├── page.tsx                            # marketing landing
│   ├── (auth)/login, signup, forgot-password
│   ├── (app)/
│   │   ├── layout.tsx                      # sidebar shell w/ Alphenta logo
│   │   ├── templates/                      # template browser w/ AI generator
│   │   ├── studio/[flyerId]/page.tsx       # the editor
│   │   ├── inventory/                      # product table + CSV import
│   │   ├── library/                        # user-uploaded image library
│   │   ├── flyers/                         # saved flyers list
│   │   ├── store/                          # store profile settings
│   │   └── billing/                        # tier display only
│   └── api/
│       ├── generate-template/              # POST → Gemini → blueprint
│       ├── match-images/                   # fuzzy match product names → image bank
│       ├── inventory/bulk-insert/          # CSV import → DB
│       └── pos/v1/products/                # external POS push endpoint w/ Bearer auth
├── components/
│   ├── ui/                                 # 26 shadcn primitives
│   ├── auth/                               # AuthShowcase, AuthHeader, LoginForm, SignupForm
│   ├── brand/                              # AlphentaLogo, ShelfSnapLogo
│   ├── flyer-templates/                    # 12 themed templates (rendered output)
│   │   ├── _shared/                        # ProductCard, TemplateFrame, EditableRegion
│   │   ├── WeekendBigDeals.tsx … (12 total)
│   ├── editor/                             # NEW after EDITOR-REBUILD-PROMPT
│   │   ├── FlyerEditorShell.tsx
│   │   ├── TopEditorBar.tsx
│   │   ├── LeftSidebar.tsx                 # 8 tool tabs
│   │   ├── RightPanel.tsx                  # switch/case over activeTool
│   │   ├── CanvasPreview.tsx
│   │   ├── LanguageSwitcher.tsx            # NEW after BILINGUAL-PROMPT
│   │   ├── canvas/                         # HeroZone, ProductGridZone, FooterZone, ProductCard
│   │   ├── panels/                         # 8 editors (Templates / Products / Images / Text / Colors / Grid / Store / Export)
│   │   ├── modals/                         # ProductLibraryModal, EditProductDialog
│   │   └── controls/                       # LabeledSlider, ColorField, SegmentedToggle, Toggle
│   ├── templates-browser/                  # CategoryFilter, TemplateCard, TabsHeader
│   ├── product-editor/                     # EditProductDialog + sub-controls
│   ├── product-lookup/                     # ProductLookupDialog (My Library only after SKIP-PAID-IMAGES)
│   └── inventory/                          # CsvImporter, ProductRow, ImageMatchReview
├── lib/
│   ├── editor-store.ts                     # Zustand: activeTool, selectedElement, zones, undo/redo, currentLanguage
│   ├── store-profile.ts                    # owner's permanent store info (name, logo, address, contact)
│   ├── i18n.ts                             # pickLang(), useLang(), localizeUnit(), resolveCopy()
│   ├── marathi-copy-bank.ts                # curated Marathi seed phrases per theme
│   ├── sample-data.ts                      # 20 sample products
│   ├── sample-images.ts                    # getProductImageUrl() → Pollinations URL
│   ├── sample-templates.ts                 # 12 templates w/ hero images + defaultCopy { en, mr }
│   ├── local-store.ts                      # localStorage-backed image library (no backend needed for demo)
│   ├── matching.ts                         # fuse.js product-name → image_bank matcher
│   ├── render.ts                           # html-to-image + jspdf helpers
│   ├── whatsapp.ts                         # wa.me link builder
│   ├── currency.ts                         # symbol + formatting (INR / USD / AED / GBP)
│   ├── discount.ts                         # percentage calc, SAVE ₹X strings
│   └── supabase/{client,server,admin}.ts   # Supabase clients
├── supabase/
│   ├── schema.sql                          # stores, products, templates, flyers, my_library_images, etc.
│   ├── seed.sql                            # 12 templates + sample image_bank
│   └── migrations/2026_06_add_flyer_zones.sql  # NEW: zones jsonb column on flyers
├── scripts/
│   ├── seed-templates.ts
│   ├── seed-image-bank.ts                  # disabled (we use Pollinations instead)
│   └── translate-products.ts               # one-time Gemini-based Marathi translator
├── public/
│   └── logos/alphenta-logo.png             # the logo PNG
├── package.json
├── tailwind.config.ts                      # full shadcn color tokens
├── postcss.config.mjs                      # tailwindcss + autoprefixer
└── README.md
```

---

## 5. Database Schema (Supabase)

Tables (all in `supabase/schema.sql`):

- **stores** — `owner_id`, `name`, `name_mr?`, `logo_url`, `brand_primary_color`, `brand_accent_color`, `whatsapp_number`, `address`, `address_mr?`, `currency`, `price_code` (`MRP`/`BRP`), `default_paper_size`, `default_language` (`en`/`mr`)
- **products** — `store_id`, `name`, `name_mr?`, `sku`, `category`, `category_mr?`, `regular_price`, `sale_price`, `unit`, `unit_mr?`, `image_url`, `is_custom_image`, `image_source`
- **image_bank** (public read) — `canonical_name`, `display_name`, `category`, `image_url`, `aliases[]`, `brand`, `variants jsonb`
- **my_library_images** — `store_id`, `display_name`, `image_url`, `original_url`, `is_bg_removed`
- **templates** (public read) — `slug`, `name`, `name_mr?`, `description`, `description_mr?`, `preview_image_url`, `category`, `tags[]`, `product_slots`, `is_pro`, `badges[]`, `sort_order`, `hero_image_url`, `supportedLanguages[]`, `defaultCopy jsonb`
- **flyers** — `store_id`, `template_id`, `title`, `valid_from`, `valid_to`, `paper_size`, `primary_color`, `accent_color`, `product_ids uuid[]`, `product_states jsonb`, `zones jsonb`, `language`, `copyOverrides jsonb`, `png_url`, `pdf_url`, `status`
- **flyer_versions** — `flyer_id`, `snapshot jsonb`, `created_by`
- **usage_log** — `store_id`, `action`, `metadata`
- **pos_api_tokens** — `store_id`, `token_hash`, `name`, `last_used_at`

RLS enabled on every table with a store_id. Policy: only rows whose `store_id` belongs to a store with `owner_id = auth.uid()`.

Storage buckets: `image-bank` (public), `store-uploads` (auth), `flyers-generated` (public), `header-images` (public).

---

## 6. Codex Prompt Queue (Order Matters)

I have authored a sequence of prompts to feed to OpenAI Codex CLI. They're all `.md` files in the repo root. **Run in this order:**

| # | File | Purpose | Status |
|---|---|---|---|
| 1 | `RESUME-PROMPT.md` | Fix CSS pipeline (broken Tailwind v3/v4 hybrid) + build missing studio sub-components (ToolSidebar, Canvas, EditableText, RightPanel, etc.) | Probably ran ✅ |
| 2 | `SKIP-PAID-IMAGES-PROMPT.md` | Replace remove.bg ($9/mo) with @imgly/background-removal (free browser-side); drop the global image bank requirement; add paste-screenshot (Ctrl+V) + bulk drag-drop uploads to My Library | Probably ran ✅ |
| 3 | `AUTH-POLISH-PROMPT.md` | Rebuild login/signup as split-screen branded design (red gradient left panel w/ floating mockup cards, clean form right). No Google auth yet | Probably ran ✅ |
| 4 | `FIX-NOW-PROMPT.md` | Fixes for: Edit Product dialog renders inline instead of modal; image upload broken; login redirected to /inventory instead of /templates; studio layout overlap; squashed radio buttons; product card placeholders show ugly text | Probably ran ✅ |
| 5 | `BRAND-AND-IMAGES-FIX.md` | Rename previous brand wording to "Flyer Studio" everywhere; surface Alphenta logo in sidebar/auth/landing/studio/favicon; give every sample product a real default image via Pollinations.ai; add "Change image" hover overlay on product cards | Probably ran ✅ |
| 6 | `POLISH-PROMPT.md` | Lock the Alphenta brand palette (primary `#ED1648`, accent `#FFD700`, dark sidebar); rebuild marketing landing; polish templates browser, studio editor, edit product dialog; add empty/loading/error states; mobile pass | Probably ran ✅ |
| 7 | `FEATURE-PARITY-PROMPT.md` | (1) Store Settings auto-fill module; (2) Themed templates with rich Pollinations hero artwork (Monsoon, Cricket Match, Diwali, etc.); (3) AI Template Generator using Gemini API — type theme, get new template in 10s; (4) Edit Product modal full competitor parity | Just queued |
| 8 | `EDITOR-REBUILD-PROMPT.md` | Strategic editor rebuild — three-zone JSON flyer structure (Hero / ProductGrid / Footer); 8-tab left sidebar with activeTool-routed right panel (only one editor visible at a time); Zustand store; canvas click → element selection → auto-route activeTool | Just queued |
| 9 | `BILINGUAL-PROMPT.md` | Add English + Marathi support with code-mixing rules (Marathi for prose, English for MRP/SAVE/OFF/BOGO/₹/numbers/brand names); lazy-load Devanagari font; extend Gemini generator with `targetLanguages`; CSV importer accepts optional `name_mr` column; existing 12 templates stay English-only with `EN` badge | Just queued |
| 10 | `SHIP-PROMPT.md` | Final production wiring — replace sample-data with real Supabase queries; wire signup → store row creation; demo seed (12 products + 1 sample flyer on first login); loading/error states; mobile pass; SEO meta; Vercel deploy config; client onboarding doc | NOT yet run — deferred until UI is locked |

---

## 7. Key Product Decisions (and why)

### Decision: Code-mixing for Marathi flyers
The reference Marathi supermarket flyers (e.g. D Mall — Spice Power, Hyper Deal Drop) **mix Marathi and English** by category. Marathi for prose; English for commerce. Specifically:
- **Marathi:** hero headline, subheadline, product names, store name, address, footer prose
- **English (always):** `MRP`, `SAVE`, `OFF`, `BUY 1 GET 1 FREE`, `BOGO`, `FLAT X% OFF`, currency symbol `₹`, all numeric digits (use Arabic 0-9, never Devanagari ०-९), phone numbers, brand names in Latin script (Amul, Lay's, Britannia, Maggi)
- **CSS:** `text-transform: uppercase` is DISABLED for any `lang="mr"` element (Devanagari has no uppercase form)

This decision is encoded in `BILINGUAL-PROMPT.md` Section 1.

### Decision: Pollinations.ai for product images (not paid stock)
remove.bg charges $9/month for 200 background removals. A 300-image FMCG stock pack costs $50-100. Both eat margin. Decision: use **Pollinations.ai** (free, no API key, no rate limit) to generate product photography on demand from the product name. Quality is "demo-acceptable" — owner can replace any image with their own photo via the Library upload flow (file picker / drag-drop / paste screenshot Ctrl+V).

### Decision: Gemini for AI Template Generator
Free tier: 15 req/min, 1500/day. The user (Alphenta admin) types a theme like "Diwali Sale" or "Cricket Match" — Gemini returns a JSON blueprint with name, slug, title, subtitle, colors, hero artwork prompt. Pollinations renders the hero artwork. New template appears in templates browser within 10 seconds. **This is how Alphenta avoids hiring a designer to ship new themed templates weekly.**

### Decision: Localhost dev port 3010, not 3000
The user has multiple Next.js apps running. 3010 is used to avoid collision.

### Decision: Frontend-first, backend later
The Supabase wiring (`SHIP-PROMPT.md`) is deferred until the UI is locked. For now, the app runs entirely on sample data + localStorage. This lets the user iterate on look-and-feel with the client without breaking real data. The localStorage layer is in `lib/local-store.ts`.

### Decision: Three-zone JSON flyer structure (Hero / ProductGrid / Footer)
Not a free-form Canva-style editor. Each flyer is a JSON document with three named zones. Each zone has its own controls. This makes templates predictable and exportable.

### Decision: 8-tab left sidebar with strict routing
Templates / Products / Images / Text / Colors / Grid / Store / Export. The right panel renders EXACTLY ONE editor at a time based on `activeTool`. No mixing. This was a critical UX fix — earlier the right panel was a dumping ground of all settings.

### Decision: `activeTool` vs `selectedElement` priority
- Clicking left sidebar always sets `activeTool`. Does not change selection.
- Clicking canvas sets `selectedElement` AND auto-routes `activeTool` (e.g. clicking a product card → `activeTool = "products"`).
- Clicking empty canvas → `selectedElement = none`, `activeTool` unchanged.

Encoded in `EDITOR-REBUILD-PROMPT.md` Section 5.

### Decision: Brand colors
- Primary: `#ED1648` (Alphenta red-pink) — HSL `351 89% 49%`
- Accent: `#FFD700` (gold) — HSL `48 100% 50%`
- Sidebar: dark `#2D3340` ish — HSL `220 18% 14%`
- Foreground: warmer near-black — HSL `220 13% 13%`

### Decision: Field naming
All database / TypeScript field names use `snake_case` matching SQL: `image_url`, `sale_price`, `regular_price`, `whatsapp_number`, `brand_primary_color`. NOT camelCase. This was inconsistent in early drafts and Codex got confused — now standardized.

### Decision: 12 existing templates stay English-only
After bilingual support is added, the existing 12 templates (Weekend Big Deals, Festival Mega Sale, Fresh Today, Weekly Essentials, Single Hero Deal, Combo Pack, One Grab Many Smiles, Refresh Your Cart, Beyond The Basics, Fish So Fresh, Mobile Mania, Double The Delight) keep `supportedLanguages: ["en"]` and get an `EN` badge on their cards. New AI-generated templates can be bilingual (`["en", "mr"]`) and get `EN · MR` badges. Owner can manually add Marathi to an old template by typing in the editor's Marathi mode — that writes to `copyOverrides["mr:hero.headline"]` etc., without touching English.

---

## 8. Current Known Issues

These were caught in iteration but should be verified after the queued prompts (7-9) finish:

1. **The Tailwind CSS pipeline was broken** at one point — `globals.css` had a Tailwind v4 import (`@import "shadcn/tailwind.css"`) but the project is on Tailwind v3. `RESUME-PROMPT.md` fixed this; needs visual verification after each prompt run that styles still load.

2. **Pollinations.ai image quality is variable** — sometimes generates great product photos, sometimes generates weird abstract art. Mitigation: owner can swap any image via Library upload (file / drag-drop / paste Ctrl+V).

3. **Codex sometimes deletes preserved files** — this is why every prompt now starts with an explicit "PRESERVE — do NOT delete" list (Section 0 in `EDITOR-REBUILD-PROMPT.md` and `BILINGUAL-PROMPT.md`).

4. **Folder was moved mid-build** — original location `C:\Users\LENOVO\OneDrive\Documents\ALEPHENTA FLYAER WORKS\shelfsnap` to current `D:\ALEPHENTA FLYAER WORKS\shelfsnap`. Done to escape OneDrive sync conflicts that were locking files during dev.

5. **No GitHub repo yet** — code is local only. Recommend `git init`, `git add .`, `git commit` after every prompt to avoid losing work.

6. **No real Supabase project yet** — currently sample data + localStorage. `SHIP-PROMPT.md` handles real Supabase setup when the time comes.

---

## 9. Roadmap (What Hasn't Been Built Yet)

After the queued prompts (7-9) finish:

### Phase A — Polish & validate (1-2 days)
- Run prompts 7, 8, 9 in order
- Manual test pass: click every page, every button, every editor tool
- Take screenshots of all 9 routes for client demo deck
- Fix any visual regressions

### Phase B — Real backend (1 day) — via `SHIP-PROMPT.md`
- Sign up for Supabase, paste `schema.sql`, get env vars
- Sign up for Gemini AI Studio, get API key
- Replace sample-data with real DB queries in: inventory, library, flyers, store, templates, studio
- Wire signup → create store row + optional demo seed (12 products + 1 sample flyer)
- All Server Actions + API routes wired
- Manual end-to-end test with a fresh signup

### Phase C — Deploy (half day)
- `git init`, push to GitHub
- Connect Vercel, paste env vars, deploy
- Buy a domain ($10/yr) or use `*.vercel.app`
- Set up custom domain in Supabase Auth → Site URL

### Phase D — Client onboarding (half day)
- Create client's store account
- Pre-load their actual product CSV
- Upload their logo + brand colors
- Record a 5-minute Loom walkthrough
- Charge the client

### Phase E — Post-launch features (after first client live)
- Google OAuth login (was deliberately deferred)
- Multi-page flyers (Pro feature)
- Multi-store accounts (Pro feature)
- Shelf Tags (the "Coming Soon" tab)
- WhatsApp Business API integration (currently using `wa.me` deep-link, which works but requires user to click)
- Stripe billing for paid tiers
- Email weekly digest of generated flyers
- Admin analytics dashboard

---

## 10. Pricing Model (Not Yet Implemented)

Suggested tiers when Stripe is wired:

| Tier | Price | Features |
|---|---|---|
| Starter | ₹999/month | 10 flyers/month, all templates, 1 store |
| Growth | ₹2,499/month | Unlimited flyers, AI bg removal, brand colors, AI template generator |
| Pro | ₹4,999/month | Multi-store, WhatsApp broadcast, custom templates, POS API |

First client offer: ₹1,500/month locked for 6 months OR ₹15,000 one-time setup + ₹500/month.

---

## 11. Why Two Languages Only (English + Marathi)

The first client is in Maharashtra. Marathi is a clear differentiator (no competitor offers it). Hindi is deferred because:
- Most Hindi-speaking supermarket owners are comfortable with English flyers
- Adding Hindi triples the testing matrix
- Marathi market is large (110M+ speakers) and underserved
- We can add Hindi later in 2 hours using the same i18n scaffold (just add `hi` to the `Lang` union and the copy-bank)

---

## 12. How to Continue this Project

If a new AI assistant is reading this to help, here's what to do:

1. **Read the current state.** Open the repo folder, look at:
   - `package.json` for installed deps
   - `app/(app)/studio/[flyerId]/page.tsx` for editor entry point
   - `lib/editor-store.ts` if it exists (Zustand state)
   - `lib/sample-data.ts` for current sample products
   - `lib/sample-templates.ts` for current templates
   - `components/flyer-templates/` to see all 12 templates
   - `lib/store-profile.ts` for store settings shape

2. **Verify the queued prompts have run.** Look for:
   - Does `app/(app)/store/page.tsx` have the full store profile form? → FEATURE-PARITY-PROMPT ran
   - Does `app/api/generate-template/route.ts` exist with Gemini code? → FEATURE-PARITY-PROMPT ran
   - Does `components/editor/` have 30+ files? → EDITOR-REBUILD-PROMPT ran
   - Does `lib/i18n.ts` exist with `pickLang()`? → BILINGUAL-PROMPT ran

3. **Run the app:** `npm run dev` → http://localhost:3010

4. **Take screenshots** of:
   - `/` (marketing)
   - `/login`
   - `/templates`
   - `/studio/[any-flyer-id]`
   - `/inventory`
   - `/library`
   - `/store`

5. **Identify gaps** — anything visually broken, missing controls, broken interactions

6. **Write focused prompts** to fix only the gaps. Each prompt should:
   - Start with a "PRESERVE" list of files that must not be modified
   - Specify exact file paths for new files
   - Include acceptance criteria for self-verification
   - Use schema field names that match existing code (`image_url` not `imageUrl`, `sale_price` not `salePrice`)

7. **Hand the prompt to Codex CLI** in this folder. Codex implements; you verify.

---

## 13. Files in the Repo Root (Documentation)

| File | Purpose |
|---|---|
| `01-MASTER-BUILD-PLAN.md` | Original 5-day build plan (early scaffolding doc) |
| `02-DATABASE-SCHEMA.sql` | Original schema design (now lives in `supabase/schema.sql`) |
| `03-SAMPLE-TEMPLATE.html` | Original HTML mockup of a flyer template |
| `CODEX-PROMPT.md` | The original mega-spec for the whole app |
| `RESUME-PROMPT.md` | Prompt 1 — CSS fix + missing components |
| `SKIP-PAID-IMAGES-PROMPT.md` | Prompt 2 — drop remove.bg + global image bank |
| `AUTH-POLISH-PROMPT.md` | Prompt 3 — rebuild login/signup |
| `FIX-NOW-PROMPT.md` | Prompt 4 — modal bugs, upload, redirect, layout |
| `BRAND-AND-IMAGES-FIX.md` | Prompt 5 — rename + logo + product images |
| `POLISH-PROMPT.md` | Prompt 6 — brand colors + visual polish across all screens |
| `FEATURE-PARITY-PROMPT.md` | Prompt 7 — store settings + themed templates + Gemini generator + edit modal parity |
| `EDITOR-REBUILD-PROMPT.md` | Prompt 8 — strategic 3-zone editor with 8-tab routing |
| `BILINGUAL-PROMPT.md` | Prompt 9 — English + Marathi with code-mixing |
| `SHIP-PROMPT.md` | Prompt 10 — final Supabase wiring + deploy |
| `RESUME.md` | Auto-generated by Codex after the folder-move recovery |
| `PROJECT-BRIEFING.md` | **This document — comprehensive handoff for any AI** |

---

## 14. Critical Conventions to Respect

If you (the AI helping with this project) are about to write code or a new prompt, respect these conventions:

- **Field names are snake_case** matching SQL: `image_url`, `sale_price`, `name_mr`, `whatsapp_number`.
- **Marathi text uses Arabic numerals** for digits (`₹113`, never `₹११३`).
- **English commerce terms stay English in Marathi mode**: `MRP`, `SAVE`, `OFF`, `BUY 1 GET 1 FREE`, `BOGO`, `FLAT X% OFF`.
- **Never apply `text-transform: uppercase` to Marathi text.**
- **Pollinations URLs are stable per product name** (seed is derived from the name hash).
- **Editor uses Zustand**, not React Context or prop drilling.
- **Right panel renders exactly one editor** based on `activeTool`. Never two.
- **Templates DO NOT mutate `products` rows.** All edits live in `flyer.product_states` per-flyer overrides.
- **No backend yet.** The app currently runs on sample data + localStorage. Supabase wiring is `SHIP-PROMPT.md`.
- **No Google OAuth yet.** Email + password only until the final ship pass.
- **Tailwind v3.** Not v4. Do not use `@import "tw-animate-css"` or other v4-only syntax in globals.css.
- **Every new prompt must have a "PRESERVE" list at the top** to prevent Codex from rebuilding existing working files.

---

## 15. One-Paragraph Pitch for the Client

"Alphenta Flyer Studio turns your existing product list into print-ready and WhatsApp-ready promotional flyers in under 5 minutes. Your staff stops wasting 30 minutes per flyer in Canva. Pick from a growing library of themed templates — Monsoon Sale, Big Match, Diwali, Combo Deals, Weekend Specials — refreshed every week. Switch between English and Marathi with one click. Download a high-resolution PDF for your local printer, plus a WhatsApp-optimized image to blast to your customer broadcast groups. Your inventory, your prices, your brand colors — all auto-filled from your store profile so you never type them twice."

---

End of briefing. Paste this into ChatGPT (or any AI assistant) along with your specific question and they'll have the full context needed to help.
