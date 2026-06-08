# EDITOR REBUILD — strategic supermarket flyer builder

Paste this entire file into Codex CLI as a single task. **Scope: the Flyer Editor (Studio) only.** This rebuild fixes the editor architecture so each left-sidebar tool opens only its own editor in the right panel, never mixed.

---

## 0. PRESERVE — do NOT delete, rebuild, or regenerate these files

These already work and must remain untouched unless this prompt explicitly tells you to modify them:

- `app/(app)/layout.tsx` (sidebar shell with Alphenta logo)
- `app/(auth)/**/*` (login, signup, forgot-password)
- `components/auth/**/*` (AuthShowcase, AuthHeader, LoginForm, SignupForm)
- `components/ui/**/*` (all 26 shadcn primitives)
- `components/brand/AlphentaLogo.tsx`
- `components/flyer-templates/**/*` (12 templates + _shared)
- `lib/sample-data.ts`, `lib/sample-images.ts`, `lib/sample-templates.ts`
- `lib/store-profile.ts`, `lib/local-store.ts`
- `lib/currency.ts`, `lib/discount.ts`, `lib/whatsapp.ts`, `lib/matching.ts`, `lib/render.ts`
- `lib/supabase/**/*`
- `app/api/**/*`
- `supabase/schema.sql`, `supabase/seed.sql`
- `app/page.tsx` (marketing landing)
- `app/(app)/templates/`, `app/(app)/inventory/`, `app/(app)/library/`, `app/(app)/flyers/`, `app/(app)/store/`, `app/(app)/billing/`
- `public/logos/alphenta-logo.png`

**You will EXTEND existing files where needed** (the existing flyer template components must accept the new zone-based JSON props in addition to their current props — backwards-compatible). You will CREATE new files for the editor shell, editor panels, and the Zustand store. The list of files to create is in Section 11.

---

## 1. MISSION

Rebuild the Flyer Editor at `app/(app)/studio/[flyerId]/page.tsx` into a strategic, controlled supermarket flyer builder. Feel: Canva + supermarket inventory + product-first workflow. Not a free-form vector tool. Each left-sidebar tab opens its own focused editor in the right panel — never mixed.

A supermarket owner must complete a flyer in under 5 minutes:
1. Pick a template
2. Add or replace products
3. Edit prices
4. Edit headline + date
5. Confirm store details (auto-filled from store profile)
6. Export for WhatsApp or print

---

## 2. FLYER ZONE STRUCTURE — three editable zones

Refactor the flyer template into three named zones rendered top-to-bottom. Every flyer has the same three zones, but with template-specific styling.

### Zone A — Hero (campaign / emotion area)
- Store logo placeholder (top-left, optional)
- Background image (template-default or user-uploaded)
- Headline text (editable)
- Subheadline text (editable)
- Offer date badge (editable)
- Optional category/theme label
- Overlay darkness slider

### Zone B — Product Grid (sales area)
- Configurable columns (2 / 3 / 4 / 5 / auto)
- Configurable product count (template default + add/remove)
- White rounded product cards
- Price badge overlapping product image from the left
- Product name below image
- Optional MRP, optional discount badge
- Hover edit controls per card

### Zone C — Footer (conversion area)
- Store logo
- Store name
- Address
- Phone / WhatsApp
- Optional social icons + Google Maps / QR placeholder
- Auto-filled from Store Settings (`lib/store-profile.ts`)

---

## 3. TEMPLATE DATA STRUCTURE

Define a new type in `lib/types.ts` (add, do not replace existing types):

```ts
// Strategic zone-based flyer state — superset of the existing flyer row
export interface FlyerZones {
  hero: {
    backgroundImage: string | null;
    headline: string;
    subheadline: string;
    offerDate: string;
    logoVisible: boolean;
    dateBadgeVisible: boolean;
    dateBadgeColor: string;
    overlayDarkness: number;        // 0..1
    textColor: string;
    textSize: "small" | "medium" | "large";
    textAlign: "left" | "center" | "right";
  };
  productGrid: {
    columns: 2 | 3 | 4 | 5 | "auto";
    productCount: number;
    cardStyle: "white-rounded" | "boxed" | "minimal";
    priceBadgeStyle: "red-left" | "red-floating" | "boxed" | "pill";
    priceBadgeColor: string;
    priceBadgeSize: number;          // -40..+40 pct
    productAreaBackground: string;
    cardBackground: string;
    cardSpacing: number;             // px
    cardRadius: number;              // px
    imageScale: number;              // 0.5..1.5
    showProductName: boolean;
    showMRP: boolean;
    showDiscount: boolean;
    productIds: string[];            // ordered list, length = productCount
  };
  footer: {
    logoVisible: boolean;
    socialIconsVisible: boolean;
    qrVisible: boolean;
    backgroundColor: string;
    textColor: string;
    customTermsText?: string;
  };
}
```

This is added to the existing `flyers` table via a new jsonb column `zones`. Migration:

```sql
-- supabase/migrations/2026_06_add_flyer_zones.sql
ALTER TABLE flyers ADD COLUMN IF NOT EXISTS zones jsonb;
```

For the demo (no backend wired yet), persist `zones` per-flyer in `localStorage` under key `shelfsnap_flyer_zones_v1:{flyerId}`.

Default zone values come from the template: each template definition in `lib/sample-templates.ts` gets a new `defaultZones: FlyerZones` field.

---

## 4. ZUSTAND STORE — `lib/editor-store.ts` (create new)

The editor needs centralized state across many controls. Use Zustand. Install if not present: `npm install zustand`.

```ts
"use client";
import { create } from "zustand";
import type { FlyerZones } from "./types";

export type ActiveTool =
  | "templates"
  | "products"
  | "images"
  | "text"
  | "colors"
  | "grid"
  | "store"
  | "export";

export type SelectedElement =
  | { type: "none" }
  | { type: "hero" }
  | { type: "grid" }
  | { type: "product"; productId: string }
  | { type: "footer" }
  | { type: "text"; elementId: string }
  | { type: "image"; elementId: string };

interface EditorState {
  flyerId: string | null;
  zones: FlyerZones | null;
  activeTool: ActiveTool;
  selectedElement: SelectedElement;
  isDirty: boolean;
  // history
  undoStack: FlyerZones[];
  redoStack: FlyerZones[];
  // actions
  init: (flyerId: string, zones: FlyerZones) => void;
  setActiveTool: (tool: ActiveTool) => void;
  selectElement: (sel: SelectedElement) => void;
  updateZones: (updater: (z: FlyerZones) => FlyerZones) => void;
  undo: () => void;
  redo: () => void;
  save: () => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  flyerId: null,
  zones: null,
  activeTool: "products",
  selectedElement: { type: "none" },
  isDirty: false,
  undoStack: [],
  redoStack: [],

  init: (flyerId, zones) => set({ flyerId, zones, isDirty: false, undoStack: [], redoStack: [] }),

  setActiveTool: (tool) => set({ activeTool: tool }),

  selectElement: (sel) => {
    // Canvas selection auto-routes the active tool per the priority rule below.
    const tool: ActiveTool =
      sel.type === "hero" ? "images"
      : sel.type === "product" ? "products"
      : sel.type === "grid" ? "grid"
      : sel.type === "footer" ? "store"
      : sel.type === "text" ? "text"
      : sel.type === "image" ? "images"
      : get().activeTool;
    set({ selectedElement: sel, activeTool: tool });
  },

  updateZones: (updater) => {
    const cur = get().zones;
    if (!cur) return;
    const next = updater(cur);
    set({
      zones: next,
      isDirty: true,
      undoStack: [...get().undoStack, cur].slice(-50),
      redoStack: [],
    });
  },

  undo: () => {
    const { undoStack, zones } = get();
    if (undoStack.length === 0 || !zones) return;
    const prev = undoStack[undoStack.length - 1];
    set({
      zones: prev,
      undoStack: undoStack.slice(0, -1),
      redoStack: [...get().redoStack, zones],
      isDirty: true,
    });
  },

  redo: () => {
    const { redoStack, zones } = get();
    if (redoStack.length === 0 || !zones) return;
    const next = redoStack[redoStack.length - 1];
    set({
      zones: next,
      redoStack: redoStack.slice(0, -1),
      undoStack: [...get().undoStack, zones!],
      isDirty: true,
    });
  },

  save: () => {
    const { flyerId, zones } = get();
    if (!flyerId || !zones) return;
    localStorage.setItem(`shelfsnap_flyer_zones_v1:${flyerId}`, JSON.stringify(zones));
    set({ isDirty: false });
  },
}));
```

---

## 5. PRIORITY RULE — sidebar click vs canvas click

When BOTH could update `activeTool`, this is the rule:

1. **Clicking the left sidebar tab** ALWAYS sets `activeTool` to that tool. Does NOT change `selectedElement`.
2. **Clicking a canvas element** sets `selectedElement` AND auto-routes `activeTool` per the mapping in `selectElement` above.
3. **Clicking elsewhere on the canvas (empty area)** sets `selectedElement = { type: "none" }`, leaves `activeTool` as-is.

The right panel reads `activeTool` only to decide which editor to render. The selected element provides scoping/context inside that editor (e.g. ColorEditor shows scoped controls if `selectedElement.type === "product"`, otherwise shows global colors).

---

## 6. RIGHT PANEL ROUTING

Render exactly one editor based on `activeTool`. Switch/case:

```tsx
import { TemplatePicker } from "@/components/editor/panels/TemplatePicker";
import { ProductsEditor } from "@/components/editor/panels/ProductsEditor";
import { ImageEditor } from "@/components/editor/panels/ImageEditor";
import { TextEditor } from "@/components/editor/panels/TextEditor";
import { ColorEditor } from "@/components/editor/panels/ColorEditor";
import { GridEditor } from "@/components/editor/panels/GridEditor";
import { StoreEditor } from "@/components/editor/panels/StoreEditor";
import { ExportPanel } from "@/components/editor/panels/ExportPanel";

export function RightPanel() {
  const activeTool = useEditorStore((s) => s.activeTool);
  switch (activeTool) {
    case "templates": return <TemplatePicker />;
    case "products":  return <ProductsEditor />;
    case "images":    return <ImageEditor />;
    case "text":      return <TextEditor />;
    case "colors":    return <ColorEditor />;
    case "grid":      return <GridEditor />;
    case "store":     return <StoreEditor />;
    case "export":    return <ExportPanel />;
    default:          return <ProductsEditor />;
  }
}
```

**Never render two editors at the same time.** The right panel must have exactly one editor mounted.

---

## 7. LEFT SIDEBAR — 8 tabs

`components/editor/LeftSidebar.tsx` (create new). Vertical icon-bar, 72px wide, with icon + tiny label below each.

Tabs in this exact order (products is second-from-top because it's the main workflow):

| Order | activeTool | Lucide icon  | Label     |
|-------|-----------|--------------|-----------|
| 1     | templates | LayoutGrid   | Templates |
| 2     | products  | ShoppingBag  | Products  |
| 3     | images    | ImageIcon    | Images    |
| 4     | text      | Type         | Text      |
| 5     | colors    | Palette      | Colors    |
| 6     | grid      | Grid3x3      | Grid      |
| 7     | store     | Store        | Store     |
| 8     | export    | Download     | Export    |

Each button styling:
- `flex flex-col items-center gap-1 py-3 w-full cursor-pointer transition`
- Inactive: `text-muted-foreground hover:bg-secondary`
- Active: `bg-primary/10 text-primary` with left border `border-l-2 border-primary`
- Tooltip on hover (use shadcn `Tooltip`)

Click handler: `useEditorStore.getState().setActiveTool(tool)`.

---

## 8. EACH EDITOR PANEL — what to show, what NOT to show

Each panel is its own file. Strict scope: shows only the controls listed below. Never includes controls from another tool.

### 8a. `TemplatePicker.tsx`
Show: search input, category chips (festival/weekend/combo/match/monsoon/school/all), grid of template cards (current template highlighted), Apply button.
Do NOT show: text, color, image, grid, product, store, export controls.

### 8b. `ProductsEditor.tsx`
Show: search input, product count badge, ordered list of products on the flyer (drag to reorder), per-row controls (replace image, edit name/price/MRP, duplicate, delete, hide, move left/right), "Add Product" button that opens `ProductLibraryModal`.
If `selectedElement.type === "product"`, auto-scroll to and highlight that product in the list.
Do NOT show: text, color, image (global), grid, store, export, template controls.

### 8c. `ImageEditor.tsx`
Show: Logo upload + alignment + size + visibility toggle, Hero background image upload + replace + fit (Fit/Fill/Crop) + opacity, Seasonal badge upload, Product image bulk upload (drops images into Library), background-removal toggle for new uploads.
If `selectedElement.type === "hero"`, scoped to hero background controls; if `selectedElement.type === "image"`, scoped to that image's controls.
Do NOT show: color, text, grid, product, store, export, template controls.

### 8d. `TextEditor.tsx`
Show: Headline, Subheadline, Date range (editable text inputs feeding `zones.hero`), font family (system / Inter / Geist / Poppins), font size, font weight, text color, text alignment, letter spacing, text-shadow toggle, "Reset to template default" button.
If `selectedElement.type === "text"`, scoped to that specific text region.
Do NOT show: image, color (global), grid, product, store, export, template controls.

### 8e. `ColorEditor.tsx`
Show only colors:
- Global text color
- Header background color
- Product area background color
- Product card background color
- Price badge color
- MRP badge color
- Date badge color
- Footer background color
- Footer text color
- Terms section background color
- "Apply brand colors" button (loads from `lib/store-profile.ts`)
- "Reset colors" button
If `selectedElement.type === "product"`, replace with per-product color overrides (price bg, mrp bg, badge color).
Do NOT show: text fields, image upload, grid layout, product list, template picker, export options, store form.

### 8f. `GridEditor.tsx`
Show: Paper size (A5/A4/A3), Product grid columns (segmented 2/3/4/5/auto), Product count (number stepper), Card spacing slider, Card radius slider, Product image scale slider, Price badge style (segmented red-left/red-floating/boxed/pill), Price badge size slider, Price container style dropdown, Show/hide product name toggle, Show/hide MRP toggle, Show/hide discount toggle, "Edit grid layout" button (opens drag-resize mode).
Do NOT show: color, text, image, product list, template, export, store.

### 8g. `StoreEditor.tsx`
Show only store-profile controls (reads/writes `lib/store-profile.ts`):
- Store logo upload
- Store name
- Address
- Phone
- WhatsApp number
- Footer visibility toggle
- Social icons visibility toggle
- QR / Google Maps placeholder visibility toggle
- "Save store settings" button
Do NOT show: product grid, colors, hero, template, export, text styling.

### 8h. `ExportPanel.tsx`
Show: Download for WhatsApp (PNG/JPG), Download Print PDF, Export quality (pixel ratio 1/2/3), "Hide editor icons during export" toggle, "Hide watermark" toggle, "Preview before export" button.
Do NOT show: editing settings.

---

## 9. CANVAS SELECTION BEHAVIOR

`components/editor/CanvasPreview.tsx` renders the flyer at A4 default size and handles click selection.

Selection visuals:
- Selected zone: blue 2px solid outline, floating label pill top-left ("Hero", "Product Grid", "Footer", "Product: Tomato")
- Hover: same outline at 30% opacity
- Hide all selection outlines + labels + hover edit icons when `export-rendering` class is on `<body>` (added during export capture)

Click targets and routing (via `selectElement`):
| Click target          | selectElement                          | auto activeTool |
|-----------------------|----------------------------------------|-----------------|
| Hero area             | `{ type: "hero" }`                     | images          |
| Product Grid empty    | `{ type: "grid" }`                     | grid            |
| Product card          | `{ type: "product", productId }`       | products        |
| Footer                | `{ type: "footer" }`                   | store           |
| Editable text         | `{ type: "text", elementId }`          | text            |
| Free-floating image   | `{ type: "image", elementId }`         | images          |
| Empty canvas area     | `{ type: "none" }`                     | (unchanged)     |

Pressing Escape sets `selectedElement` to none.

---

## 10. PRODUCT CARD COMPONENT — `components/editor/canvas/ProductCard.tsx` (create new, separate from flyer-template ProductCard)

Note: existing `components/flyer-templates/_shared/ProductCard.tsx` keeps working for non-editor render. The editor uses its own enhanced version with hover controls.

Field names match the existing schema:

```ts
interface ProductCardProps {
  id: string;
  image_url: string | null;
  name: string;
  sale_price: number;
  regular_price?: number | null;
  unit?: string | null;
  // styling
  badgeStyle: "red-left" | "red-floating" | "boxed" | "pill";
  badgeColor: string;
  cardBackground: string;
  cardRadius: number;
  imageScale: number;
  showMRP: boolean;
  showDiscount: boolean;
  showName: boolean;
  // selection / interaction
  isSelected: boolean;
  isHovered: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onReplaceImage: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onHide: () => void;
}
```

Visual hierarchy:
- Card: `bg-white rounded-xl shadow-sm overflow-hidden relative`, radius from `cardRadius`
- Image area: ~50% of card height, image centered, `transform: scale(${imageScale})`
- Price badge: overlaps top-left of image area (when `badgeStyle === "red-left"`), `bg-[${badgeColor}] text-white font-black px-3 py-1.5 rounded-r-md absolute top-3 left-0 z-10`
- Product name: bottom of card, `text-center font-semibold text-sm line-clamp-2`, hidden if `!showName`
- Hover overlay (only when `isHovered && !exporting`): row of 4 small action icons top-right corner — Pencil (edit), Link2 (replace), Copy (duplicate), X (delete)
- Selected state: 2px solid blue ring `ring-2 ring-blue-500 ring-offset-2`

---

## 11. FILES TO CREATE (exact paths)

```
lib/
  editor-store.ts                              # Zustand store (Section 4)

app/(app)/studio/[flyerId]/
  page.tsx                                     # REWRITE: orchestrates FlyerEditorShell
  loading.tsx                                  # skeleton

components/editor/
  FlyerEditorShell.tsx                         # top-level layout
  TopEditorBar.tsx                             # back arrow, title, save, undo, redo, preview, export buttons, upgrade
  LeftSidebar.tsx                              # 8-tab icon bar (Section 7)
  RightPanel.tsx                               # switch/case router (Section 6)
  CanvasPreview.tsx                            # renders zones, handles selection
  canvas/
    ProductCard.tsx                            # editor-version product card (Section 10)
    HeroZone.tsx                               # renders hero from zones.hero
    ProductGridZone.tsx                        # renders product grid from zones.productGrid
    FooterZone.tsx                             # renders footer from zones.footer
    SelectionOutline.tsx                       # blue outline + label pill
    QuickSetupChecklist.tsx                    # 5-step floating checklist
  panels/
    TemplatePicker.tsx
    ProductsEditor.tsx
    ImageEditor.tsx
    TextEditor.tsx
    ColorEditor.tsx
    GridEditor.tsx
    StoreEditor.tsx
    ExportPanel.tsx
  modals/
    ProductLibraryModal.tsx                    # opens from ProductsEditor "Add Product"
  controls/
    LabeledSlider.tsx                          # reusable slider w/ value label + ticks
    ColorField.tsx                             # swatch + hex input
    SegmentedToggle.tsx                        # reusable segmented control
    Toggle.tsx                                 # wraps shadcn Switch with label/sub-label
```

The existing `components/studio/` files can be deleted IF and only if every export they provide has been migrated to the new files above. Otherwise leave them in place.

---

## 12. TOP BAR — `TopEditorBar.tsx`

Global actions only. No editing controls.

Left side:
- Back arrow (`Link href="/templates"`)
- Tiny Alphenta logo (24px)
- Flyer title (inline editable)
- "Editing" / "Saved" pill (small, animated transition)

Right side, in this order:
- Undo button (disabled if `undoStack.length === 0`)
- Redo button (disabled if `redoStack.length === 0`)
- Save button (calls `useEditorStore.getState().save()`)
- Preview button (toggles `body.export-rendering` class to preview without UI chrome)
- Download for WhatsApp ▾ dropdown (PNG / JPG)
- Download for Print ▾ dropdown (PDF / PNG)
- Upgrade button (gradient pink-to-purple, links to `/billing`)

Keyboard shortcuts:
- `Ctrl/Cmd + Z` → undo
- `Ctrl/Cmd + Shift + Z` → redo
- `Ctrl/Cmd + S` → save
- `Esc` → clear selection

---

## 13. QUICK SETUP CHECKLIST — `QuickSetupChecklist.tsx`

A small floating card pinned bottom-right of the canvas area (above the studio footer). 5 checklist items, each shows ✅ when complete:

1. Template selected — true if `flyerId` exists
2. Products added — true if `zones.productGrid.productIds.length > 0`
3. Prices checked — true if every product in the grid has `sale_price > 0`
4. Store phone added — true if `useStoreProfile().whatsapp_number.length > 0`
5. Export ready — true if all of the above

When 5/5 complete, the card transforms into a green CTA: "Ready! Download your flyer →" that opens the Export panel.

Owner can dismiss the checklist; persist dismissed state in localStorage. Clicking any unchecked item opens the relevant tool (e.g. clicking "Store phone added" → `setActiveTool('store')`).

---

## 14. EXPORT REQUIREMENTS

Use `html-to-image` (already in package.json) for PNG/JPG and `jspdf` for PDF (already installed).

Capture target: the `<div id="flyer-canvas">` inside `CanvasPreview`. Before capture:
1. Add `export-rendering` class to body — CSS hides all selection outlines, hover edit icons, labels.
2. `await new Promise(r => setTimeout(r, 100))` to let CSS settle.
3. `htmlToImage.toPng(node, { pixelRatio: 3, cacheBust: true })` → blob → download.
4. Remove `export-rendering` class.

For PDF: same capture, then `new jsPDF({ format: zones.paper_size || 'a4' }).addImage(dataUrl, 'PNG', 0, 0, w, h).save()`.

---

## 15. RIGHT PANEL STYLING RULES

Apply to every panel. Width: `320px` (desktop). On `< 1024px` viewports, becomes a shadcn `Sheet` from the right opened by a "Settings" button.

- Vertical scroll only
- Section headers: `text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3`
- Group related controls in a Card with `p-4`
- Use reusable `LabeledSlider`, `ColorField`, `SegmentedToggle`, `Toggle` controls (Section 11)
- Collapsible groups (shadcn Accordion) for: Layout / Content / Style / Image / Advanced — only show groups relevant to that editor

---

## 16. PROCESS RULES

- **Verify before edit.** Read each existing file before modifying.
- **No `TODO` or stub functions.** If a feature is hard, simplify the UX but ship it complete.
- **One commit per major step:**
  1. `feat(editor): zustand store + zone types + migration`
  2. `feat(editor): new editor shell + left sidebar + right panel routing`
  3. `feat(editor): canvas with zone selection + selection outlines`
  4. `feat(editor): 8 right-panel editors`
  5. `feat(editor): product card with hover controls`
  6. `feat(editor): top bar + undo/redo + keyboard shortcuts`
  7. `feat(editor): quick setup checklist`
  8. `feat(editor): export pipeline polish`
- **Report progress.** One-line summary after each commit.

---

## 17. ACCEPTANCE CRITERIA — Codex must self-verify ALL of these

1. Visit `/studio/[any-id]` → editor loads with three visible zones (Hero / Product Grid / Footer), products populated from sample data, store info auto-filled in footer.
2. Click **Templates** in left sidebar → right panel shows ONLY `TemplatePicker`. No color, text, image, or grid controls visible anywhere in the right panel.
3. Click **Colors** in left sidebar → right panel shows ONLY `ColorEditor`. Switching to Text, Images, Grid, Products, Store, Export each shows ONLY that editor.
4. Click a product card on the canvas → it gets a blue outline + "Product: {name}" label; left sidebar Products tab becomes active; right panel switches to `ProductsEditor` scrolled to that product.
5. Click the hero area on canvas → blue outline + "Hero" label; left sidebar Images becomes active; right panel shows `ImageEditor` scoped to the hero background.
6. Click the footer on canvas → "Footer" label; right panel shows `StoreEditor`.
7. Press `Esc` → all selection outlines clear.
8. Change a color in `ColorEditor` → canvas updates within 100ms.
9. Press `Ctrl+Z` → reverts last change. `Ctrl+Shift+Z` redoes. `Ctrl+S` saves.
10. Click **Export → Download PNG** → downloads a PNG with no selection outlines, no hover icons, no editor chrome — only the flyer.
11. `QuickSetupChecklist` shows 5 items, ticks them as conditions are met, transforms into the green "Ready!" CTA at 5/5.
12. No file outside the create-list (Section 11) is deleted. The 12 existing flyer-template components still compile and render correctly under their original entry points (`/templates/[slug]`).
13. `npm run build` succeeds with zero errors. `npm test` passes. `npm run lint` clean.

If any criterion fails, fix before declaring done.

Ship it.
