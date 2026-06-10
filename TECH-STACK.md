# Flyer Studio — Tech Stack & Handover Document

**Project codename:** shelfsnap  
**GitHub:** https://github.com/alphenta247-jpg/FLAYER-STUDIO  
**Product:** SaaS flyer builder for Indian supermarkets  
**Dev server:** `npm run dev` → localhost:3003

---

## Core Framework

| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | Next.js (App Router) | 14.2.35 |
| Language | TypeScript (strict mode) | ^5 |
| React | React | 18 |
| Styling | Tailwind CSS | ^3.4.1 |
| Runtime | Node.js | 20+ |

---

## Frontend Libraries

| Library | Purpose | Version |
|---------|---------|---------|
| `@base-ui/react` | UI primitives (dialogs, popovers, tooltips, switches) — **NOT Radix, NOT shadcn** | ^1.5.0 |
| `zustand` | Global editor state management | ^5.0.14 |
| `react-hook-form` | Form state + validation | ^7.77.0 |
| `zod` | Schema validation | ^4.4.3 |
| `lucide-react` | Icons | ^1.17.0 |
| `sonner` | Toast notifications | ^2.0.7 |
| `react-colorful` | Color pickers in editor | ^5.7.0 |
| `react-rnd` | Draggable/resizable canvas elements | ^10.5.3 |
| `html-to-image` | Canvas → PNG/JPG export | ^1.11.13 |
| `jspdf` | PDF export from canvas | ^4.2.1 |
| `fuse.js` | Fuzzy search (product search) | ^7.4.2 |
| `papaparse` | CSV parsing for bulk product upload | ^5.5.3 |
| `xlsx` | Excel file parsing for inventory import | ^0.18.5 |
| `next-themes` | Dark/light theme | ^0.4.6 |
| `tailwind-merge` | Tailwind class merging utility | ^3.6.0 |
| `class-variance-authority` | Component variant styling | ^0.7.1 |

---

## Backend / Infrastructure

| Service | Purpose |
|---------|---------|
| **Supabase** | PostgreSQL database, Auth, Storage buckets, Row Level Security |
| **remove.bg API** | Background removal for product images |
| **Gemini API** | AI features (product name suggestions etc.) |

### Supabase Database Tables

| Table | Purpose |
|-------|---------|
| `stores` | One row per user — store name, logo, brand colors, WhatsApp, address |
| `products` | Store's product inventory — name, SKU, prices, image, category |
| `flyers` | Saved flyers — full `zones` JSON blob, language, title |
| `templates` | Flyer template definitions — slug, name, preview image |
| `image_bank` | Shared product image library with aliases for auto-matching |
| `my_library_images` | Per-store uploaded images (bg-removed or custom) |
| `flyer_products` | Junction table linking flyers to products |

### Supabase Storage Buckets

| Bucket | Purpose |
|--------|---------|
| `store-uploads` | Store logos, custom product images, bg-removed images |

### Auth
- Email + password via Supabase Auth
- Email confirmation enabled (user gets a confirmation link on signup)
- Server-side session via `@supabase/ssr`
- Client-side via `getBrowserSupabase()` from `lib/supabase/client.ts`
- Protected routes: `app/(app)/layout.tsx` redirects to `/login` if no session

---

## Project Structure

```
shelfsnap/
├── app/
│   ├── (auth)/          # Login, signup, forgot-password pages
│   ├── (app)/           # Protected app pages (templates, inventory, studio, etc.)
│   │   ├── templates/   # Template picker page
│   │   ├── inventory/   # Product inventory management
│   │   ├── library/     # Image library
│   │   ├── flyers/      # Saved flyers list
│   │   ├── store/       # Store profile settings
│   │   ├── billing/     # Billing page (placeholder — Razorpay not yet integrated)
│   │   └── studio/[flyerId]/  # Main flyer editor
│   ├── api/
│   │   ├── remove-bg/   # POST — calls remove.bg API, uploads to Supabase storage
│   │   └── inventory/bulk-insert/  # POST — bulk product import with image matching
│   └── page.tsx         # Landing page (public)
│
├── components/
│   ├── app/             # AppShell, sidebar nav, mobile header
│   ├── auth/            # LoginForm, SignupForm, AuthShowcase, AuthLoadingOverlay
│   ├── brand/           # FlyerStudioLogo component
│   ├── editor/
│   │   ├── canvas/      # ProductCard, ProductGridZone, HeroZone, FooterZone, LogoBadge
│   │   ├── controls/    # Toggle, SegmentedToggle, LabeledSlider, EditorControls
│   │   ├── modals/      # EditDateModal
│   │   ├── panels/      # ProductsEditor, GridEditor, TextEditor, ColorEditor, ExportPanel, etc.
│   │   └── product/     # ProductCardToolbar, EditProductModal, AddProductSlot
│   ├── templates-browser/  # Template grid and card components
│   └── ui/              # Base UI wrappers: Button, Input, Dialog, AlertDialog, Sheet, etc.
│
├── lib/
│   ├── editor-store.ts  # Zustand store — all flyer state lives here
│   ├── types.ts         # All TypeScript types (FlyerZones, Product, ProductState, etc.)
│   ├── discount.ts      # Price calculations, offer badge text, DEFAULT_PRICING_SETTINGS
│   ├── flyer.ts         # Flyer defaults, paper dimensions, template helpers
│   ├── canvas-export.ts # HTML canvas → PNG/PDF export logic
│   ├── product-controls.ts  # Product state normalization
│   ├── sample-data.ts   # Sample products, flyers, image bank for demo mode
│   ├── sample-templates.ts  # 9 built-in flyer templates
│   ├── store-profile.ts # localStorage store profile helpers
│   ├── supabase/
│   │   ├── client.ts    # getBrowserSupabase() — browser-side Supabase client
│   │   └── server.ts    # getServerSupabase() — server-side Supabase client
│   ├── brand.ts         # APP_BRAND constants (name, colors, logo path)
│   └── utils.ts         # cn() utility (clsx + tailwind-merge)
│
├── supabase/
│   ├── schema.sql       # Full database schema — run this to set up DB
│   ├── seed.sql         # Seed data for image bank
│   └── migrations/      # SQL migrations for schema changes
│
└── public/
    └── logos/           # Brand logos (transparent PNG, outline mark, etc.)
```

---

## Key Architecture Decisions

**1. localStorage-first editor**
The editor writes to localStorage immediately (instant, offline-capable). Supabase is written async as best-effort. This means the editor never blocks on network.

**2. FlyerZones JSON blob**
All flyer content (hero, product grid, footer, pricing settings) is stored as a single `zones` JSON blob in the `flyers.zones` Supabase column. No separate table per zone.

**3. Base UI — not Radix/shadcn**
Despite shadcn-style wrapper components in `components/ui/`, the primitives underneath are `@base-ui/react` (v1.5.0). Do NOT install `@radix-ui/*` packages — they will conflict.

**4. Canvas export**
Flyer export captures the live DOM element `#flyer-canvas` using `html-to-image`. No server-side rendering. Export happens entirely in the browser.

**5. Demo mode**
If a user has no products, `sampleProducts` from `lib/sample-data.ts` are shown automatically. Same for flyers. No separate demo account needed.

---

## Environment Variables

Create `.env.local` in project root:

```env
NEXT_PUBLIC_SUPABASE_URL=           # Your Supabase project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=      # Supabase anon/public key
SUPABASE_SERVICE_ROLE_KEY=          # Supabase service role key (server-only)
REMOVE_BG_API_KEY=                  # remove.bg API key
GEMINI_API_KEY=                     # Google Gemini API key
NEXT_PUBLIC_APP_URL=                # e.g. http://localhost:3003
```

---

## Running Locally

```bash
# Install dependencies
npm install

# Start dev server
npm run dev
# → http://localhost:3003

# Run unit tests
npm run test

# Run e2e tests (requires dev server running)
npm run test:e2e

# Build for production
npm run build
```

---

## What's Not Built Yet (Pending)

| Feature | Status |
|---------|--------|
| Razorpay billing / subscription plans | ❌ Not started — billing page is a placeholder |
| Watermark on free tier exports | ❌ Toggle exists in UI but draws nothing |
| Flyer save/load from Supabase | ⚠️ Prompt written, needs running |
| Legal pages (Terms, Privacy) | ❌ Not started |
| Vercel production deployment | ❌ Not deployed — runs locally only |
| Mobile-responsive editor | ❌ Editor is desktop-only |

---

## Languages Supported

- English (`en`) — default
- Marathi (`mr`) — bilingual support in product names, store info, flyer copy

---

## Third-party API Keys Needed

| Service | Get key from | Used for |
|---------|-------------|---------|
| Supabase | supabase.com → project settings | Database + Auth + Storage |
| remove.bg | remove.bg/dashboard | Product image background removal |
| Google Gemini | aistudio.google.com | AI product suggestions |

