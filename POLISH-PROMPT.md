# POLISH PROMPT — make every screen look client-demo ready

Paste this into Codex CLI **after** `RESUME-PROMPT.md` and `SKIP-PAID-IMAGES-PROMPT.md` finish.

Do NOT wire any backend yet. This pass is purely visual/interaction polish so we can show the client a beautiful, working-looking demo. Sample data stays. Supabase wiring comes later in `SHIP-PROMPT.md`.

---

## MISSION

Take the current functional app and bring every screen to the same visual quality as the Flyerworks reference shown to the team. The benchmark is: a non-technical supermarket owner sees a screenshot of any page and says "this looks like a real product I'd pay for." No half-finished states. No placeholder gray boxes outside of intentional empty-states.

---

## BRAND SYSTEM (lock this first)

### Colors — replace HSL values in `app/globals.css` `:root`

Alphenta brand palette:
- `--background: 0 0% 100%` (white)
- `--foreground: 220 13% 13%` (near-black, warmer than pure black)
- `--primary: 351 89% 49%` (Alphenta red-pink #ED1648)
- `--primary-foreground: 0 0% 100%`
- `--accent: 48 100% 50%` (gold #FFD700)
- `--accent-foreground: 220 13% 13%`
- `--secondary: 220 14% 96%` (soft gray)
- `--muted: 220 14% 96%`
- `--muted-foreground: 220 9% 46%`
- `--border: 220 13% 91%`
- `--ring: 351 89% 49%` (matches primary)
- `--destructive: 0 84% 60%`
- Sidebar tokens: `--sidebar: 220 18% 14%` (dark sidebar against light content); `--sidebar-foreground: 0 0% 98%`; `--sidebar-primary: 351 89% 49%`; `--sidebar-accent: 220 16% 22%`; `--sidebar-border: 220 16% 22%`

Dark mode variants in the `.dark` block: invert background/foreground; primary and accent stay the same.

### Typography

Geist Sans is already loaded. Tighten the scale:
- Headings: `font-black`, tracking-tight, `text-balance`
  - h1: `text-4xl md:text-5xl`
  - h2: `text-3xl md:text-4xl`
  - h3: `text-2xl`
- Body: `text-base leading-relaxed`
- Small/help: `text-sm text-muted-foreground`
- Numbers / prices in flyers: `font-mono font-black` for clean alignment

### Spacing rhythm

Use a consistent 4/6/8 rhythm. Page padding `p-6 lg:p-10`. Card padding `p-6`. Section gaps `gap-6` or `gap-8`. Stop using `p-4` mixed with `p-5` randomly.

### Iconography

Lucide only. Use these exact icons in the named places:
- Sidebar: `LayoutTemplate`, `Package`, `ImageIcon`, `BarChart3`, `Settings`, `CreditCard`
- Studio tool sidebar: `ImageIcon`, `Type`, `Palette`, `Grid3x3`
- Product card actions: `Palette`, `Link2`, `Pencil`, `X`
- Export menu: `MessageCircle` (WhatsApp), `Printer`
- Common: `Plus`, `Search`, `Upload`, `Download`, `Trash2`, `Check`, `ChevronDown`

### Animation primitives

Already have `tailwindcss-animate`. Use it for:
- Dialog open: `animate-in fade-in zoom-in-95 duration-200`
- Sheet open: `animate-in slide-in-from-right duration-300`
- Toast: default sonner animations
- Card hover: `transition-all hover:-translate-y-0.5 hover:shadow-md`
- Button hover: `transition-colors`
- Skeleton: `animate-pulse`

No Framer Motion. Keep it CSS.

---

## SECTION 1 — Marketing landing (`app/page.tsx`)

Today this is bare. Make it a real landing page that could screenshot well in a deck:

### Hero (full viewport on desktop)
- Top: Alphenta logo (left) + nav links: Templates, Pricing, Login, Sign up
- Center: H1 "Make supermarket flyers in 5 minutes." with `text-balance`
- Subhead: "Built for kirana stores, hypermarkets, and grocery chains. Import your inventory once. Generate WhatsApp-ready and print-ready flyers in a few clicks."
- Two CTAs side by side: **Start Free** (primary) → `/signup`; **See Templates** (outline) → `/templates`
- Below the CTAs: a screenshot mockup of the studio editor (use a CSS-only mock of the editor layout with placeholder rectangles — no real screenshot file required). Slight shadow + rounded corners.

### Trust strip
A row of text logos: "Used by 12+ supermarket chains across India" + sample chain names as styled text (fake names are fine for v1: "Kirana Mart", "Daily Needs", "Big Basket Local", "FreshChoice", "Mart24").

### Features grid (3 columns)
- "Your inventory, ready to go" — Package icon — "Import once via CSV, never retype prices."
- "WhatsApp in one click" — MessageCircle icon — "Generated flyers share to your customer groups instantly."
- "Print-ready by default" — Printer icon — "A4 / A5 / A3 PDFs at 300 DPI. Hand to your local printer."

### How-it-works (3 steps with numbered circles)
1. Upload your products (CSV or paste)
2. Pick a template, drag prices to fit
3. Download for WhatsApp or print

### Templates showcase
Horizontal scroll of 6 of the 12 template thumbnails (CSS gradients + bold text fallbacks). Each card hover-lifts.

### CTA band
Full-width primary-colored section. "Ready to make your first flyer?" + Start Free button.

### Footer
Three columns: Product (Templates, Features, Pricing), Company (About, Blog placeholder, Contact), Legal (Privacy, Terms). Bottom row: © 2026 Alphenta. All rights reserved.

---

## SECTION 2 — App shell `app/(app)/layout.tsx`

Already exists from RESUME-PROMPT. Polish:

- Sidebar dark (using `--sidebar` token), `w-60`, fixed left, full height
- Logo block at top: AlphentaLogo SVG (use the existing component) + "Alphenta Flyer Studio" in `font-bold` + tiny "Supermarket flyer studio" in `text-xs text-sidebar-foreground/60`
- Divider
- Nav: each item is `flex items-center gap-3 rounded-lg px-3 py-2 text-sm`. Active state: `bg-sidebar-accent text-sidebar-accent-foreground font-medium`. Hover: `hover:bg-sidebar-accent/60`.
- Bottom of sidebar: small user pill — avatar circle + email + ChevronUp menu (Sign out)
- Main content area: `bg-background min-h-screen p-6 lg:p-10 ml-60`
- Mobile: sidebar becomes a `Sheet` triggered by a top-left hamburger button. Main content fills width.

---

## SECTION 3 — Templates browser polish

### Tabs header
Centered, rounded-full container holding three pill tabs: Templates (active), My Flyers, Shelf Tags (with `Coming Soon` chip). Active pill: dark bg, light text. Inactive: transparent, muted text. Hover: subtle.

### Search bar
Full-width below tabs, `h-14`, rounded-2xl, soft shadow, magnifying-glass icon left, placeholder "Search templates…". On focus, ring matches primary color.

### Category chips
Horizontal scroll-x on mobile, no scrollbar shown. Each chip: rounded-full, `px-4 py-2`. Inactive: `bg-secondary text-foreground`. Active: `bg-primary text-primary-foreground`. The `New` chip is always `bg-destructive text-destructive-foreground`. Dropdown variant for "Supermarket ▾" uses Popover.

### Template cards
- `rounded-2xl overflow-hidden bg-card shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-200`
- Aspect ratio 16:10 for the image area (use CSS-only stylized headers — bold gradient bg + giant white text matching each template's theme, NOT real images)
- Top-left badge if `badges` includes `trending`: pill with TrendingUp icon + "Trending" — purple bg, white text
- Top-right badge if `badges` includes `hot`: pill with Flame icon + "Hot" — purple bg, white text
- Title below the image in `font-semibold`
- Cursor pointer everywhere

### Empty state for My Flyers tab
- Centered illustration (use a large faded icon)
- "No flyers yet"
- "Pick a template above to make your first one."

### Coming Soon for Shelf Tags
- Centered card with `Construction` icon
- "Shelf tags are coming soon."
- "Join the waitlist" outline button (logs to sample data array for now)

---

## SECTION 4 — Studio editor polish

This is the most important screen — most demo time spent here.

### Top bar
- Height 64px, bg-background, border-b
- Left: back arrow + inline-editable flyer title + small "Editing" pill (when dirty) / "Saved" pill (when clean) with check icon
- Right (in this exact order):
  1. `Save` ghost button with Save icon
  2. `Download for WhatsApp ▾` — solid green (`bg-green-600 hover:bg-green-700`), MessageCircle icon, dropdown with PNG / PDF
  3. `Download for Print ▾` — solid black, Printer icon, dropdown with PNG / PDF
  4. `Upgrade →` — gradient pink/purple `bg-gradient-to-r from-pink-500 to-purple-600 text-white`, Crown icon

### Left tool sidebar
- 72px wide, bg-card, border-r
- Four buttons, vertically stacked, `flex flex-col items-center gap-1 py-3`
- Each: icon (24px) + label (10px) under
- Active tool: `bg-primary/10 text-primary` + thin primary-color left border (3px)
- Hover: `bg-secondary`

### Canvas area
- Centered, scrollable
- Yellow callout above the canvas — soft-yellow bg, `rounded-lg p-3 text-sm`, lightbulb icon: "💡 Click on any text with a dashed underline to edit it directly."
- The flyer canvas itself: drop-shadow, rounded corners (subtle), white inner bg
- Hovering a product card shows a thin primary-colored border + 4 action icons in the top-right corner (Palette, Link2, Pencil, X)
- Click any `EditableText` region: shows a dashed underline in accent color; on click becomes contenteditable with a soft yellow background highlight while editing

### Right panel
- 360px wide, bg-card, border-l, scrollable
- Accordion sections (use shadcn Accordion). First 3 open by default.
- Each section header: `font-semibold text-sm uppercase tracking-wide text-muted-foreground`
- Inside each section: cards or grouped controls with consistent spacing
- Sliders: full-width, with tick marks below and value label above
- Color pickers: 32×32 square swatch + hex input next to it, side-by-side
- Hue sliders: rainbow gradient track (`bg-gradient-to-r from-red-500 via-yellow-500 via-green-500 via-cyan-500 via-blue-500 to-purple-500`) with labels under
- Segmented buttons (Paper Size, Image/Color toggles): `bg-secondary rounded-lg p-1 flex`, each segment `px-4 py-1.5 rounded-md`, active = `bg-background shadow-sm`

### Bottom page navigator
- Pill widget center-bottom: `bg-card rounded-full shadow-lg px-2 py-1 flex items-center gap-1`
- ChevronLeft button → text "Page 1 of 1" → ChevronRight button → small divider → "+ Add Page" button with Pro chip

---

## SECTION 5 — Edit Product dialog polish

Match the Flyerworks reference dialog exactly:

### Container
- Max width `max-w-4xl`, rounded-2xl, padding gone (controls own internal padding)
- Two-column flex inside

### Left column (Live Preview)
- Sticky, `w-1/3`, bg-secondary/30, p-6
- "Live Preview" label in `text-xs uppercase tracking-widest text-muted-foreground`
- A dashed-bordered card (`border-2 border-dashed border-primary/40 rounded-xl`) holds the mini preview
- Bottom of card: "✨ Updates in real-time" in `text-xs text-muted-foreground`
- Below the preview card: Product Name input, Price input, MRP input (stacked, with proper labels and char counter under name)

### Right column (Settings)
- `w-2/3 p-6 overflow-y-auto max-h-[80vh]`
- Four cards stacked, each `rounded-xl border` with these accent backgrounds:
  - Visibility Settings: white/neutral
  - Offer Badge Settings: very subtle blue tint `bg-blue-50/40`
  - Pricing Container Settings: soft yellow `bg-amber-50/50`
  - Product Name Settings: soft green `bg-emerald-50/50`
- Card headers in `font-semibold text-base mb-4`
- Toggles: shadcn Switch component, with label on left, switch on right, sub-label under label in `text-xs text-muted-foreground`
- Radio group for badge type: 3 in a row, full-width cards each with a border, active gets `border-primary bg-primary/5`
- Sliders use the polished design from Section 4

### Footer
- Sticky bottom row inside dialog: `border-t p-4 flex justify-end gap-3 bg-background`
- Cancel (ghost) + Save Changes (primary)

---

## SECTION 6 — Product Lookup dialog (My Library only)

After SKIP-PAID-IMAGES-PROMPT this is just My Library.

- Dialog title "Product Lookup" with subtitle "Upload and manage your personal product image collection"
- Top right: green "↑ Upload Product" button + secondary "Paste Screenshot (Ctrl+V)" button next to it
- Search bar full-width
- "Showing N of N products" small text under search
- Grid of cards: 5 columns on desktop, 3 on tablet, 2 on mobile
- Each card: square image, padded, rounded, hover-lift, name below
- Empty state when library is empty: centered illustration + helpful copy + the two upload buttons big and centered

---

## SECTION 7 — Inventory page polish

- Toolbar: search left, filter tabs (`All`, `Has Sale Price`, `Missing Image`, `By Category ▾`), right side `+ Add Product` button + `Import CSV` outline button
- Sample products table: rounded-xl border container with `divide-y`
- Each row hovers `bg-secondary/30`
- Image cell: 48×48 rounded thumbnail OR clickable gray "Add photo" box with Plus icon
- Name: `font-medium`
- Prices: tabular-nums for alignment
- Image source badge: small pill with category color (bank = blue, library = green, none = gray)
- Actions cell: Pencil + Link + Trash icons, only visible on row hover
- Empty state: centered, "No products yet" + Import CSV CTA

---

## SECTION 8 — Library page polish

- Big drag-drop dropzone at top: `border-2 border-dashed rounded-2xl p-12 text-center hover:border-primary hover:bg-primary/5 transition`
- Inside: large Upload icon + "Drop product photos here" + "or click to select files" + sub-text "PNG, JPG up to 5MB each. Paste a screenshot with Ctrl+V."
- Toggle for "Remove background automatically" with helpful sub-text
- Grid of uploaded images below — same card style as Product Lookup
- Each card: image + name (editable on click) + small trash icon top-right on hover

---

## SECTION 9 — Empty states everywhere

Build a reusable `<EmptyState />` component:

```tsx
interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: string
  action?: { label: string; href?: string; onClick?: () => void }
}
```

Render as centered card: 64px icon in `text-muted-foreground/40`, h3 in `font-bold text-xl`, paragraph in `text-muted-foreground max-w-md`, primary action button.

Use it on: My Flyers tab (no flyers), Library (no images), Inventory (no products), Templates browser (no search results).

---

## SECTION 10 — Loading & error states

### Loading
Every async page gets a `loading.tsx` with a skeleton matching the page layout (use shadcn Skeleton). Examples:
- `/inventory/loading.tsx` — toolbar skeleton + table row skeletons (10 rows)
- `/templates/loading.tsx` — tabs + grid of 8 skeleton cards
- `/studio/[id]/loading.tsx` — full editor skeleton (sidebar + canvas + right panel placeholders)

### Error
Every route group has `error.tsx`:
- AlertOctagon icon
- "Something went wrong"
- Friendly sub-text
- "Try again" + "Go to dashboard" buttons

---

## SECTION 11 — Toast system

Use sonner. Configure once in app layout:
- Position: `bottom-right`
- Theme matches our brand
- Default duration 3s, error 5s
- Icons: Check for success, AlertTriangle for warning, AlertCircle for error

Wrap all sample-data mutations to fire toasts: "Product added", "Flyer saved", "Image uploaded", etc.

---

## SECTION 12 — Micro-interactions

- Button hover: scale 1.0 → no scale, just color shift (subtle is better than bouncy)
- Card hover: `-translate-y-0.5 shadow-md` transition 150ms
- Dialog open: fade + zoom-95 → 100
- Sheet open: slide from edge
- Skeleton loading: gentle `animate-pulse`
- Success toast: brief slide-up + bounce
- Disabled buttons: `opacity-50 cursor-not-allowed`
- Focus rings on every interactive element: `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`

---

## SECTION 13 — Mobile responsiveness pass

Test these viewports and fix:

| Viewport | Pages to fix |
|---|---|
| 375×812 (iPhone) | sidebar → bottom sheet; templates 1-col grid; studio: tool sidebar bottom, right panel as Sheet, canvas takes rest |
| 768×1024 (iPad portrait) | sidebar shows icon-only at 72px; right panel narrows to 280px; canvas centered |
| 1024×768 (iPad landscape) | full layout works as desktop |

Ensure no horizontal scroll anywhere. Touch targets ≥ 44×44px.

---

## SECTION 14 — Demo data so screens look full

Without backend wiring yet, `lib/sample-data.ts` should be rich enough to make every screen feel real. Expand it to include:
- 20 sample products with realistic Indian grocery names, prices, categories
- 6 sample flyers (mix of drafts and published, with thumbnails generated CSS-only)
- 8 library images (use placeholder picsum.photos URLs or solid color squares with product names)
- 1 sample store with logo + brand colors + WhatsApp number

Every page reads from this on first render so visiting a fresh URL doesn't show empty states unless intentional.

---

## SECTION 15 — Screenshot-ready

When done, all 9 routes should screenshot well for a sales deck:
1. `/` — marketing landing
2. `/login` — clean two-column auth
3. `/signup` — clean two-column auth
4. `/templates` — grid of cards with badges
5. `/templates/[slug]` — template detail page with "Use this template" CTA
6. `/studio/[id]` — the editor showing a populated flyer with sliders / controls visible
7. `/inventory` — table with 10+ rows showing real-looking data
8. `/library` — grid of uploaded images
9. `/store` — settings form filled out

If any of these would look bare or broken on a screenshot, fix.

---

## ACCEPTANCE CRITERIA

1. `npm run build` succeeds with zero errors.
2. Every page renders without empty white space below the fold on a 1440×900 viewport.
3. Marketing landing has a hero, features grid, how-it-works, template showcase, CTA band, footer.
4. Studio editor has the full polished right panel: Paper Size, Grid Layout, Image Settings, Grid Settings, Color Customization accordion sections.
5. Edit Product dialog has the four colored cards (white, soft-blue, soft-amber, soft-emerald) with proper sliders.
6. Every page has a `loading.tsx` skeleton.
7. Every route group has an `error.tsx`.
8. All 20+ sample products visible on `/inventory`.
9. Three template cards have visible `Trending` and `Hot` badges.
10. Templates browser tabs work and filter chips filter the grid.
11. Hover any template card → it lifts and shows shadow.
12. Hover any button → smooth color transition, no jank.
13. Open any dialog → smooth fade + zoom-in animation.
14. Mobile viewport (375px wide): no horizontal scroll, all flows usable.
15. Take screenshots of `/`, `/templates`, `/studio/sample-id`, `/inventory`, `/library` — each looks like a real product, not a prototype.

---

## PROCESS RULES

- **No backend yet.** Do not wire to Supabase in this pass. Sample data only.
- **Verify before edit.** Read each file you intend to change.
- **Commit per section.** 15 commits, one per section. Easy rollback.
- **No `TODO`, `FIXME`, or unfinished components.**
- **Tell me what changed.** After each section: one-line summary.

Ship a beautiful demo.
