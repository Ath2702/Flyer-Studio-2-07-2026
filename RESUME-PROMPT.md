# RESUME PROMPT — paste this entire file into Codex CLI

You are resuming an in-progress build in this directory: `D:\ALEPHENTA FLYAER WORKS\shelfsnap`. The master spec for this app is `CODEX-PROMPT.md`. Read it now in full before changing anything.

**Do not rebuild anything that already exists.** First, read every file referenced in the "Already built" list below to confirm it is intact. Then implement only the items in the "Fix" and "Missing" sections.

---

## 0. Root cause of the current "unstyled HTML" rendering

The CSS pipeline is broken. The app compiles and runs, but the browser receives no styles. Three concrete defects:

1. **`app/globals.css` line 2** — `@import "shadcn/tailwind.css";` references a file that does not exist. This causes PostCSS to abort and ship empty CSS to the browser. **Delete this line.**
2. **`app/globals.css` line 1** — `@import "tw-animate-css";` is Tailwind v4 syntax; we are on v3. **Delete this line.** Use the `tailwindcss-animate` plugin (already in `package.json` devDependencies) instead.
3. **`tailwind.config.ts`** — only defines `background` and `foreground` color tokens. Every shadcn component references `border`, `input`, `ring`, `primary`, `secondary`, `destructive`, `muted`, `accent`, `popover`, `card`, plus `sidebar` variants. None exist, so every shadcn component renders unstyled even after Defect 1 and 2 are fixed.
4. **`postcss.config.mjs`** — missing `autoprefixer`. Add it.

The fixes below resolve all four.

---

## 1. ALREADY BUILT — verify, do not recreate

### App routes (Next.js App Router)
- `app/layout.tsx` (root) — uses Geist fonts, imports `./globals.css`
- `app/page.tsx` (marketing landing)
- `app/(auth)/login/page.tsx`
- `app/(auth)/signup/page.tsx`
- `app/(app)/templates/page.tsx`
- `app/(app)/templates/[slug]/page.tsx`
- `app/(app)/studio/[flyerId]/page.tsx`
- `app/(app)/inventory/page.tsx`
- `app/(app)/inventory/import/page.tsx`
- `app/(app)/library/page.tsx`
- `app/(app)/flyers/page.tsx`
- `app/(app)/store/page.tsx`
- `app/(app)/billing/page.tsx`

### API routes
- `app/api/match-images/route.ts`
- `app/api/inventory/bulk-insert/route.ts`
- `app/api/pos/v1/products/route.ts`
- `app/api/remove-bg/route.ts`
- `app/api/flyers/[id]/render/route.ts`

### shadcn/ui (full set, all 26)
button, input, dropdown-menu, tabs, slider, switch, radio-group, select, label, textarea, card, badge, popover, scroll-area, separator, skeleton, sonner, table, tooltip, alert, avatar, checkbox, toggle, dialog, sheet, toggle-group

### All 12 flyer templates
WeekendBigDeals, FestivalMegaSale, FreshToday, WeeklyEssentials, SingleHero, ComboPack, OneGrabManySmiles, RefreshYourCart, BeyondTheBasics, FishSoFresh, MobileMania, DoubleTheDelight + shared (TemplateFrame, ProductCard, EditableRegion)

### lib helpers
`lib/utils.ts`, `lib/types.ts`, `lib/currency.ts`, `lib/discount.ts`, `lib/whatsapp.ts`, `lib/matching.ts`, `lib/render.ts`, `lib/storage.ts`, `lib/flyer.ts`, `lib/sample-data.ts`, `lib/supabase/{client,server,admin}.ts`, plus tests in `lib/core.test.ts`

### Database
`supabase/schema.sql`, `supabase/seed.sql`, plus `scripts/seed-templates.ts` and `scripts/seed-image-bank.ts`

### Brand
`components/brand/AlphentaLogo.tsx`, `components/brand/ShelfSnapLogo.tsx`, `public/logos/alphenta-logo.png`

---

## 2. FIX — do these first, in order (CSS pipeline)

### 2a. Replace `app/globals.css` entirely with this content

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 0 0% 3.9%;
    --card: 0 0% 100%;
    --card-foreground: 0 0% 3.9%;
    --popover: 0 0% 100%;
    --popover-foreground: 0 0% 3.9%;
    --primary: 0 84% 51%;
    --primary-foreground: 0 0% 98%;
    --secondary: 0 0% 96.1%;
    --secondary-foreground: 0 0% 9%;
    --muted: 0 0% 96.1%;
    --muted-foreground: 0 0% 45.1%;
    --accent: 50 100% 50%;
    --accent-foreground: 0 0% 9%;
    --destructive: 0 84.2% 60.2%;
    --destructive-foreground: 0 0% 98%;
    --border: 0 0% 89.8%;
    --input: 0 0% 89.8%;
    --ring: 0 84% 51%;
    --sidebar: 0 0% 98.5%;
    --sidebar-foreground: 0 0% 14.5%;
    --sidebar-primary: 0 84% 51%;
    --sidebar-primary-foreground: 0 0% 98%;
    --sidebar-accent: 0 0% 96%;
    --sidebar-accent-foreground: 0 0% 14%;
    --sidebar-border: 0 0% 90%;
    --sidebar-ring: 0 84% 51%;
    --radius: 0.625rem;
  }
  .dark {
    --background: 0 0% 3.9%;
    --foreground: 0 0% 98%;
    --card: 0 0% 3.9%;
    --card-foreground: 0 0% 98%;
    --popover: 0 0% 3.9%;
    --popover-foreground: 0 0% 98%;
    --primary: 0 84% 51%;
    --primary-foreground: 0 0% 9%;
    --secondary: 0 0% 14.9%;
    --secondary-foreground: 0 0% 98%;
    --muted: 0 0% 14.9%;
    --muted-foreground: 0 0% 63.9%;
    --accent: 50 100% 50%;
    --accent-foreground: 0 0% 9%;
    --destructive: 0 62.8% 30.6%;
    --destructive-foreground: 0 0% 98%;
    --border: 0 0% 14.9%;
    --input: 0 0% 14.9%;
    --ring: 0 84% 51%;
    --sidebar: 0 0% 9%;
    --sidebar-foreground: 0 0% 98%;
    --sidebar-primary: 0 84% 51%;
    --sidebar-primary-foreground: 0 0% 98%;
    --sidebar-accent: 0 0% 14.9%;
    --sidebar-accent-foreground: 0 0% 98%;
    --sidebar-border: 0 0% 14.9%;
    --sidebar-ring: 0 84% 51%;
  }
}

@layer base {
  * {
    @apply border-border;
  }
  body {
    @apply bg-background text-foreground;
  }
}
```

### 2b. Replace `tailwind.config.ts` entirely with this

```ts
import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "monospace"],
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
export default config;
```

### 2c. Replace `postcss.config.mjs` with this

```js
const config = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
export default config;
```

### 2d. Make sure `autoprefixer` is installed

If `package.json` does not already list `autoprefixer` under `devDependencies`, install it: `npm install -D autoprefixer`.

### 2e. Restart the dev server

Kill any running `next dev` and start fresh: `npm run dev`. Visit `http://localhost:3010/inventory` — the page should now have proper styling (cards, table borders, buttons, colors). If it does not, stop and report what you see.

---

## 3. MISSING — build these after the CSS fix is verified

### 3a. `app/(app)/layout.tsx` (CRITICAL — does not exist yet)

This is the sidebar shell every authenticated page expects. Build it as a server component with:
- Left sidebar (~240px wide on desktop, collapsible to icons on mobile/tablet via shadcn `Sheet`)
- Top of sidebar: Alphenta logo (`<AlphentaLogo />`) + "Alphenta Flyer Studio" title + "Supermarket flyer studio" subtitle
- Nav links with lucide icons: Templates (LayoutTemplate), Inventory (Package), Library (Image), Flyers (BarChart3), Store (Settings), Billing (CreditCard)
- Active link gets `bg-sidebar-accent text-sidebar-accent-foreground` styling
- Below children area, the main content uses `flex-1 p-6 lg:p-8 bg-background`
- Wrap children with `<Toaster />` from `sonner` so toasts work app-wide
- Auth guard: read Supabase session server-side; if no user, `redirect('/login')`

**Important:** if the inventory page (or any other (app) page) currently has its own inline nav/logo, remove those — the (app)/layout.tsx renders them once. The screenshot showed nav appearing twice, which means duplicate rendering needs to be cleaned up.

### 3b. Missing studio sub-components — `components/studio/`

Currently only `StudioLayout.tsx` and `DateContainer.tsx` exist. Build the rest per Section 5 of `CODEX-PROMPT.md`:
- `ToolSidebar.tsx` (Images/Text/Colors/Grid icons)
- `Canvas.tsx` (renders active template, scales to viewport)
- `EditableText.tsx` (dashed underline → contenteditable on click → blur saves to `flyer.editable_text_overrides`)
- `RightPanel.tsx` (accordion: Paper Size, Grid Layout, Image Settings, Grid Settings, Color Customization)
- `PaperSizeSelector.tsx` (A5/A4/A3 segmented buttons that rescale canvas)
- `GridEditMode.tsx` (react-rnd wrapper, snap-to-12-col grid, persists to `flyer.grid_layout.cells`)
- `ColorCustomizer.tsx` (primary + accent pickers, reset link)
- `ExportMenu.tsx` (split buttons: "Download for WhatsApp ▾ PNG/PDF" and "Download for Print ▾ PNG/PDF" — wires `lib/render.ts` + `lib/whatsapp.ts`)

Wire `StudioLayout.tsx` to use all of them. The studio page (`app/(app)/studio/[flyerId]/page.tsx`) must already accept the flyerId param and load draft state from Supabase.

### 3c. Missing product-editor sub-components — `components/product-editor/`

Currently only `EditProductDialog.tsx` exists. Per Section 7 of `CODEX-PROMPT.md`, extract or build:
- `VisibilityToggles.tsx` (3 switches: Show Price / Show MRP Label / Show Offer Badge)
- `OfferBadgeSettings.tsx` (radio: Percentage / SAVE / Custom; with amber warning when MRP missing for Percentage mode)
- `SizeSlider.tsx` (reusable -40% to +40%, step 5, tick marks)
- `FontSizeSlider.tsx` (-100% to +100%, step 25)
- `LivePreview.tsx` (mini ProductCard that updates on every state change)

Make sure the dialog persists into the flyer's `product_states` jsonb array (shape defined in Section 7 of the spec) and never mutates the underlying `products` row.

### 3d. Missing product-lookup tabs — `components/product-lookup/`

Currently only the parent `ProductLookupDialog.tsx` exists. Build the two tabs per Section 8:
- `SearchProductsTab.tsx` — fuse.js fuzzy-search across `image_bank` (canonical_name + aliases + variants jsonb). Show "N results found" and "All N results loaded" hints. Grid of square cards.
- `MyLibraryTab.tsx` — list current store's `my_library_images`. Search bar, "Showing N of N", green `↑ Upload Product` button. Upload flow: dropzone → store-uploads → optional `/api/remove-bg` → insert `my_library_images` → auto-assign to product.

### 3e. Missing inventory sub-components — `components/inventory/`

Currently only `CsvImporter.tsx` exists. Build:
- `ProductRow.tsx` (inline-edit name/price, image thumbnail with swap action, upload-custom button, bg-remove button, delete)
- `ImageMatchReview.tsx` (queue of products with `image_url = NULL`; for each, show suggested matches from `image_bank` with scores; one-click confirm)

Then refactor `app/(app)/inventory/page.tsx` to use `ProductRow` in the table rows and add a "Needs Review" filter that opens `ImageMatchReview`.

### 3f. Missing templates-browser tabs — `components/templates-browser/`

Currently has `TemplatesBrowser.tsx`, `CategoryFilter.tsx`, `TemplateCard.tsx`. Per Section 4, add:
- `TabsHeader.tsx` — three tabs: **Templates** (active), **My Flyers**, **Shelf Tags** (with `Coming Soon` chip — show but disable click). Wires to `?tab=...` URL param so it survives refresh.

### 3g. `image-bank-assets/` folder

Create at repo root with a `README.md` inside explaining: "Drop transparent-background PNGs here. Name each file in kebab-case matching `image_bank.canonical_name` (e.g. `tomato.png`, `amul-butter-500g.png`). Run `npm run seed:image-bank` to upload."

Update `scripts/seed-image-bank.ts` to read this folder, upload each PNG to the `image-bank` Supabase bucket, and upsert a row into `image_bank` keyed on `canonical_name`.

---

## 4. ACCEPTANCE CRITERIA — re-verify all 15 from Section 14 of CODEX-PROMPT.md

Specifically, before declaring complete:

1. Visit `/templates` — see categorized templates with `Trending`/`Hot`/`New` badges, working chip filter, working tabs (Templates active, My Flyers populated, Shelf Tags showing Coming Soon).
2. Visit `/studio/[any-flyer-id]` — full editor renders: left tool sidebar, canvas with template, right accordion panel. Click a dashed-underline text region — it becomes editable. Move a hue slider — canvas changes within 200ms.
3. Visit `/inventory` — table styled correctly, sample rows render, "Import CSV" button styled as primary.
4. Visit `/inventory/import` — drop a CSV — column mapping UI appears with auto-guessed mappings.
5. Open Edit Product dialog on any product card — all toggles/radios/sliders update live preview.
6. Click "Download for Print → PDF" in studio — downloads a real A4 PDF with no cut-off.
7. Run `npm test` — all tests still pass.
8. Run `npm run build` — clean build with no errors.

---

## 5. PROCESS RULES (read these before editing)

- **Verify before edit.** Open each file you intend to change first. If it already matches the target, skip it.
- **No `TODO`, `FIXME`, or stub functions.** If a feature is hard, simplify it but ship it complete.
- **Do not regenerate shadcn components** — they are all present.
- **Do not change the database schema** — `supabase/schema.sql` is already correct.
- **Do not touch the 12 flyer templates** — they are already built.
- **Commit after each section.** Run `git add . && git commit -m "fix: <what>"` after each of the four sections in 2, and after each missing component in 3.
- **Report progress.** After each section, say "Section 2a complete — globals.css replaced", etc.

Ship it.
