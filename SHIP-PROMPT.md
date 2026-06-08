# SHIP PROMPT — the last one. Paste, queue, sleep.

This is the **third and final** prompt to make ShelfSnap production-ready. Run the previous two first:
1. `RESUME-PROMPT.md` (CSS fix + missing components)
2. `SKIP-PAID-IMAGES-PROMPT.md` (free in-browser bg removal + library uploads)

After those finish, paste THIS file into Codex. It wires the app to real Supabase, adds proper auth, polishes every screen, creates demo data so a brand-new client sees a working product on first login, makes it mobile-responsive, and prepares the Vercel deployment.

When this prompt completes, the product is shippable to your first client.

---

## SECTION 1 — Wire every page to real Supabase (no more sample data)

Currently most pages import from `lib/sample-data.ts`. Replace with real Supabase queries.

### 1a. Server Components first, Client Components second

Every page in `app/(app)/` should fetch initial data in a Server Component using `lib/supabase/server.ts`, then pass data down to interactive Client Components. Pattern:

```tsx
// app/(app)/inventory/page.tsx (server component)
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { InventoryTable } from "@/components/inventory/InventoryTable";

export default async function InventoryPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null; // layout handles redirect

  const { data: store } = await supabase.from("stores").select("*").eq("owner_id", user.id).single();
  const { data: products } = await supabase
    .from("products")
    .select("*")
    .eq("store_id", store!.id)
    .order("updated_at", { ascending: false });

  return <InventoryTable initialProducts={products ?? []} store={store!} />;
}
```

Apply this pattern to: inventory, library, flyers, store, billing, templates ([slug] page), studio ([flyerId] page).

### 1b. Delete `lib/sample-data.ts` references from runtime code

Keep the file for tests only. Remove every import of `sampleProducts` from any page or component used at runtime.

### 1c. Mutations via Server Actions

For form submissions (CSV import, product edit, flyer save, store settings), use Next.js Server Actions instead of API routes where possible. Cleaner, type-safe, automatic revalidation:

```tsx
// app/(app)/store/actions.ts
"use server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const StoreSchema = z.object({
  name: z.string().min(1).max(120),
  brand_primary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  whatsapp_number: z.string().optional(),
});

export async function updateStore(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const parsed = StoreSchema.parse(Object.fromEntries(formData));
  await supabase.from("stores").update(parsed).eq("owner_id", user.id);
  revalidatePath("/store");
}
```

Use the same pattern for: product create/update/delete, flyer save, library upload metadata insert.

### 1d. Keep these as API routes (they need to be HTTP-callable)

- `/api/pos/v1/products` — external POS systems hit this
- `/api/flyers/[id]/render` — accepts base64 PNG upload from client
- `/api/match-images` — invoked client-side after CSV import

---

## SECTION 2 — Auth flow that actually works

### 2a. Sign up creates a store automatically

In `app/(auth)/signup/page.tsx` (server action handler), after creating the auth user:

```ts
const { data: authData, error } = await supabase.auth.signUp({ email, password });
if (error || !authData.user) return { error: error?.message ?? "Sign up failed" };

// Create the store immediately so the user never sees an empty state
await supabaseAdmin.from("stores").insert({
  owner_id: authData.user.id,
  name: storeName,
  whatsapp_number: whatsappNumber,
});

redirect("/templates?welcome=1");
```

Use the service-role client (`lib/supabase/admin.ts`) for the store insert so it bypasses RLS during account creation.

### 2b. `app/(app)/layout.tsx` enforces auth

Already built in RESUME-PROMPT. Verify it does:
1. Server-side `getUser()` check
2. `redirect("/login")` if no user
3. Loads the user's store row and passes it via React context to all children

### 2c. Welcome banner on first login

When `?welcome=1` is on the URL, show a dismissible banner at the top of `/templates`:
- "Welcome to ShelfSnap! Pick a template below to make your first flyer in 5 minutes."
- "Don't have products yet? [Import from CSV] or [Add manually]"

### 2d. Forgot-password flow

Add `app/(auth)/forgot-password/page.tsx`:
- Email input
- Calls `supabase.auth.resetPasswordForEmail(email, { redirectTo: ... })`
- Shows success toast, no error reveal (don't leak whether email is registered)

Add `app/(auth)/reset-password/page.tsx`:
- New password + confirm
- Calls `supabase.auth.updateUser({ password })`
- Redirects to `/templates`

---

## SECTION 3 — Demo seed so first login is delightful, not empty

A brand-new client should NOT see empty tables. Build a "demo store" seed they can opt into.

### 3a. On signup, offer "Start with demo data"

In the signup form, add a checkbox **"Pre-load 12 sample products + 1 sample flyer so I can explore"** (default ON).

If checked, after creating the store:
```ts
import { seedDemoStore } from "@/lib/seed-demo";
await seedDemoStore(authData.user.id, storeRow.id);
```

### 3b. Create `lib/seed-demo.ts`

```ts
"use server";
import { createSupabaseAdmin } from "./supabase/admin";

const DEMO_PRODUCTS = [
  { name: "Fresh Tomato", category: "vegetables", sale_price: 45, regular_price: 60, unit: "1 kg" },
  { name: "Onion", category: "vegetables", sale_price: 34, regular_price: 48, unit: "1 kg" },
  { name: "Potato", category: "vegetables", sale_price: 25, regular_price: 36, unit: "1 kg" },
  { name: "Amul Butter", category: "dairy", sale_price: 265, regular_price: 295, unit: "500g" },
  { name: "Amul Gold Milk", category: "dairy", sale_price: 65, regular_price: 70, unit: "1 L" },
  { name: "Basmati Rice", category: "staples", sale_price: 649, regular_price: 760, unit: "5 kg" },
  { name: "Atta", category: "staples", sale_price: 299, regular_price: 340, unit: "5 kg" },
  { name: "Sunflower Oil", category: "oil", sale_price: 164, regular_price: 190, unit: "1 L" },
  { name: "Maggi Noodles", category: "snacks", sale_price: 48, regular_price: 56, unit: "pack" },
  { name: "Lay's Classic", category: "snacks", sale_price: 32, regular_price: 40, unit: "pack" },
  { name: "Coca-Cola", category: "beverages", sale_price: 39, regular_price: 45, unit: "750ml" },
  { name: "Surf Excel", category: "household", sale_price: 219, regular_price: 250, unit: "1 kg" },
];

export async function seedDemoStore(userId: string, storeId: string) {
  const admin = createSupabaseAdmin();

  const products = DEMO_PRODUCTS.map(p => ({
    ...p,
    store_id: storeId,
    sku: p.name.toUpperCase().replace(/\s+/g, "-"),
    image_source: "none",
  }));
  const { data: inserted } = await admin.from("products").insert(products).select();

  // Create one sample flyer using the first 6 products
  await admin.from("flyers").insert({
    store_id: storeId,
    template_id: (await admin.from("templates").select("id").eq("slug","weekend-big-deals").single()).data!.id,
    title: "Sample Weekend Sale",
    valid_from: new Date().toISOString().slice(0,10),
    valid_to: new Date(Date.now() + 7*864e5).toISOString().slice(0,10),
    paper_size: "A4",
    primary_color: "#E11D2A",
    accent_color: "#FFD700",
    product_states: inserted!.slice(0,6).map((p, i) => ({
      productId: p.id,
      positionIndex: i,
      visibility: { show_price: true, show_mrp_label: true, show_offer_badge: true },
      offer_badge: { type: "percentage", size_pct: 0 },
    })),
    status: "draft",
  });
}
```

### 3c. Empty-state copy for users who skip the demo

Every empty page (inventory, library, flyers) should have:
- A friendly illustration (use a lucide icon at 64px in muted color)
- One-line headline ("No products yet.")
- One-line description ("Import a CSV or add products one at a time.")
- Primary CTA button

---

## SECTION 4 — Polish every screen

### 4a. Loading states

Every page that fetches data must have a `loading.tsx` sibling with skeleton placeholders matching the page layout (use shadcn `Skeleton`).

### 4b. Error boundaries

Every route group must have an `error.tsx` with:
- "Something went wrong" headline
- Friendly subtext (no stack traces shown)
- "Try again" button (calls `reset()`)
- "Go to dashboard" link

### 4c. Form validation messages

Every form uses react-hook-form + zod. Field errors render inline under the input in `text-destructive text-sm`. Submit button disabled while submitting; shows spinner.

### 4d. Toasts on every mutation

Use `sonner`. Success: "Saved", "Product added", "Flyer downloaded". Errors: human messages, not "Internal Server Error".

### 4e. Confirmation dialogs on destructive actions

Delete product, delete flyer, remove image from library — use shadcn `AlertDialog`. Default focus on Cancel.

### 4f. Keyboard shortcuts

In the studio editor:
- `Cmd/Ctrl + S` → Save flyer
- `Cmd/Ctrl + D` → Download PDF
- `Esc` → close any open dialog
- `Cmd/Ctrl + V` → paste image (already wired in SKIP-PAID-IMAGES-PROMPT)

Show a `?` icon bottom-right that opens a shortcut cheatsheet.

---

## SECTION 5 — Mobile-responsive editor

The supermarket owner uses a phone or tablet at the counter. Pass these checks:

- `/templates` on phone: 1-column grid, sticky search bar, swipeable category chips.
- `/studio/[id]` on tablet (portrait, 768×1024): tool sidebar collapses to a bottom bar; right panel becomes a `Sheet` (bottom drawer) opened by a settings icon in the top bar; canvas takes remaining height.
- All dialogs (`EditProductDialog`, `ProductLookupDialog`) on phone become full-screen sheets.
- Hit targets: all interactive elements ≥ 44×44 px.

---

## SECTION 6 — SEO + metadata

### 6a. Per-page metadata

In each page's `metadata` export:
- `/` → "ShelfSnap — Make supermarket flyers in 5 minutes"
- `/templates` → "Templates · ShelfSnap"
- `/studio/...` → "Editing · {flyer.title}"
- All pages: `description`, `openGraph.images`, `themeColor: "#E11D2A"`

### 6b. Favicon + app icons

Use the Alphenta logo. Generate `app/icon.png` (32×32), `app/apple-icon.png` (180×180). Keep `app/favicon.ico` already in place.

### 6c. robots.txt + sitemap

Add `app/robots.ts` (allow `/` and `/templates`; disallow `/(app)/*`).
Add `app/sitemap.ts` (lists the public pages).

---

## SECTION 7 — Deployment config

### 7a. `vercel.json`

```json
{
  "framework": "nextjs",
  "regions": ["bom1"],
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" }
      ]
    }
  ]
}
```

### 7b. Env validation

Create `lib/env.ts`:

```ts
import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
});

export const env = envSchema.parse(process.env);
```

Import from this everywhere instead of `process.env.*` directly. Fails loudly at startup if a var is missing.

### 7c. `.env.example`

Updated final contents:
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```
(No `REMOVE_BG_API_KEY` — removed in SKIP-PAID-IMAGES-PROMPT.)

### 7d. README.md — deployment section

Add a "Deploy to production" section with these exact steps:
1. Push repo to GitHub
2. Go to vercel.com → New Project → import repo
3. Add the 4 env vars from `.env.example` (paste from Supabase Project Settings → API)
4. Hit Deploy
5. After deploy succeeds, in Supabase Dashboard → Authentication → URL Configuration → set Site URL to the Vercel URL

---

## SECTION 8 — Client onboarding doc

Create `CLIENT-ONBOARDING.md` at repo root with:

1. **Welcome video link placeholder** — "Record a 5-min Loom showing template selection → product picker → export."
2. **Setup checklist** — items the client needs to provide: store name, logo (PNG), brand color (hex), WhatsApp number, address, product CSV.
3. **First flyer in 5 minutes** — numbered walkthrough.
4. **WhatsApp share tip** — "After downloading, paste the link into your customer broadcast group."
5. **Common questions** — pricing, multiple stores, mobile use, multiple users.

---

## SECTION 9 — Tests for the critical paths

Add Vitest tests for:
1. `lib/discount.ts` — percentage and SAVE-amount calculations across edge cases (MRP = sale, MRP = null, rounding).
2. `lib/matching.ts` — fuzzy match with My Library.
3. `lib/currency.ts` — formatting for INR, USD, AED, GBP.
4. `lib/seed-demo.ts` — runs without error with mocked supabase admin.
5. A smoke test that imports each of the 12 flyer template components without throwing.

Existing `lib/core.test.ts` plus these = critical path coverage.

---

## SECTION 10 — ACCEPTANCE CRITERIA (Codex must self-verify)

1. `npm run build` succeeds with zero TypeScript errors and zero unused imports.
2. `npm test` shows ≥ 15 passing tests, 0 failing.
3. `npm run lint` shows zero errors (warnings OK).
4. With valid env vars set, `npm run dev` boots and `/login` accepts a real Supabase sign-in.
5. Signing up with "demo data" checkbox creates the user, the store, 12 products, and 1 sample flyer.
6. Inventory page now reads from Supabase (not sample-data).
7. Every page that fetches data has a corresponding `loading.tsx` skeleton.
8. Every route group has an `error.tsx`.
9. All forms validate with zod and show inline errors.
10. Studio editor works on a 768×1024 viewport (tablet) without horizontal scroll.
11. `vercel.json` is present and valid.
12. `lib/env.ts` validates env vars at startup.
13. README has a "Deploy to production" section with the 5 numbered steps.
14. `CLIENT-ONBOARDING.md` exists at repo root.
15. After all sections, run `git add . && git commit -m "feat: production-ready ship"` — should succeed cleanly.

---

## PROCESS RULES (read once, then execute)

- **Verify before edit.** Read each file before modifying. Don't recreate from scratch.
- **Commit after each section.** 10 commits total (one per section). Easy to roll back any single one.
- **No `TODO`, `FIXME`, or stub functions.** If a feature is hard, simplify the UX, ship it complete.
- **Don't break what RESUME-PROMPT and SKIP-PAID-IMAGES-PROMPT built.** Every new piece must use the styled shadcn components and the in-browser bg-removal pipeline.
- **Tell me what you did.** After each section, output a one-line summary: "Section 1 complete — wired 7 pages to Supabase, removed all sample-data imports from runtime code."

Ship it.
