# FIX NOW — critical bugs blocking today's demo

Paste this into Codex CLI as a single task. **Ship today.** This prompt is surgical: fix only the bugs listed below. Do not add new features. Do not rewrite working code.

---

## CONTEXT

Looking at the current build, four blockers prevent shipping:

1. **The Edit Product dialog is not behaving as a modal** — it renders inline, overlapping the studio editor (radio buttons squashed, Grid Layout panel visible behind it, Live Preview bleeding into the canvas). It must be a proper overlay modal with backdrop and high z-index.
2. **Image upload doesn't work** — clicking Upload in Library / Inventory / Studio does nothing or errors silently.
3. **Login redirects to `/inventory`** — should land on `/templates` so the first thing a new user sees is the beautiful template grid, not an empty product table.
4. **Studio editor layout overlap** — the yellow "Click on any text..." callout overlaps the canvas content; the right panel overlaps the canvas on smaller widths.

Plus two visual polish issues that look bad in screenshots:

5. **OfferBadgeSettings radio buttons are squashed** — `Percentage / SAVE / Custom` overlap each other.
6. **Product card placeholders show the product name inside the image area** as ugly gray text. Move name below the image area; image area shows a clean colored placeholder with a Package icon.

Fix all six. Then re-verify the acceptance criteria at the bottom.

---

## FIX 1 — Edit Product dialog must be a proper modal

### Diagnose first
Read `components/product-editor/EditProductDialog.tsx`. The dialog likely:
- Uses a `<div>` wrapper instead of shadcn `<Dialog>` + `<DialogPortal>` + `<DialogOverlay>` + `<DialogContent>`, OR
- Has `DialogContent` but no `DialogPortal` so it renders in-place, OR
- Has a low `z-index` so it gets layered under other panels.

### Fix
Rewrite the dialog shell to use shadcn's full primitives:

```tsx
"use client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
// ... other imports

export function EditProductDialog({ open, onOpenChange, product, onSave }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl w-[95vw] p-0 overflow-hidden gap-0">
        <DialogHeader className="sr-only">
          <DialogTitle>Edit Product</DialogTitle>
        </DialogHeader>
        <div className="grid lg:grid-cols-[1fr_2fr] max-h-[90vh]">
          {/* LEFT — Live Preview */}
          <aside className="bg-secondary/30 p-6 border-r overflow-y-auto">
            {/* ...live preview + name/price/mrp fields... */}
          </aside>
          {/* RIGHT — Settings */}
          <section className="p-6 overflow-y-auto space-y-4">
            {/* ...visibility / badge / sliders... */}
          </section>
        </div>
        <footer className="border-t p-4 flex justify-end gap-3 bg-background">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave}>Save Changes</Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
```

Verify `components/ui/dialog.tsx` exports `DialogPortal` and `DialogOverlay` and that `DialogContent` uses them. If shadcn's default Dialog component already does this, simply switching from a hand-rolled wrapper to `Dialog/DialogContent` fixes the layering.

Also ensure no parent component renders the dialog inside a `transform`-using or `overflow-hidden` ancestor that would clip it. The dialog must be appended to `document.body` via portal.

---

## FIX 2 — Image upload that actually works (in sample-data mode)

Backend is not wired yet. Make uploads work locally so we can demo. Strategy: file → object URL → push into in-memory store (Zustand or React Context) → render immediately. Persist to `localStorage` so the demo survives a refresh.

### 2a. Create `lib/local-store.ts`

```ts
"use client";

const KEY = "shelfsnap_local_library_v1";

export interface LocalImage {
  id: string;
  name: string;
  dataUrl: string;
  createdAt: number;
}

export function getLocalLibrary(): LocalImage[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); }
  catch { return []; }
}

export function addLocalImage(file: File): Promise<LocalImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img: LocalImage = {
        id: crypto.randomUUID(),
        name: file.name.replace(/\.[^.]+$/, ""),
        dataUrl: reader.result as string,
        createdAt: Date.now(),
      };
      const all = getLocalLibrary();
      all.unshift(img);
      localStorage.setItem(KEY, JSON.stringify(all));
      window.dispatchEvent(new Event("library-changed"));
      resolve(img);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function removeLocalImage(id: string) {
  const filtered = getLocalLibrary().filter(i => i.id !== id);
  localStorage.setItem(KEY, JSON.stringify(filtered));
  window.dispatchEvent(new Event("library-changed"));
}

export function useLocalLibrary() {
  const [items, setItems] = React.useState<LocalImage[]>(getLocalLibrary);
  React.useEffect(() => {
    const handler = () => setItems(getLocalLibrary());
    window.addEventListener("library-changed", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("library-changed", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);
  return items;
}
```

Add `import React from "react";` at the top.

### 2b. Wire `app/(app)/library/page.tsx` to use it

Replace the Library page with a real working uploader:

```tsx
"use client";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Upload, Trash2, Image as ImageIcon } from "lucide-react";
import { addLocalImage, removeLocalImage, useLocalLibrary } from "@/lib/local-store";
import { toast } from "sonner";

export default function LibraryPage() {
  const items = useLocalLibrary();
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(files: FileList | null) {
    if (!files) return;
    let count = 0;
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue;
      await addLocalImage(file);
      count++;
    }
    if (count) toast.success(`Added ${count} image${count > 1 ? "s" : ""}`);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black">Your Image Library</h1>
          <p className="text-muted-foreground">Upload product photos or paste screenshots (Ctrl+V).</p>
        </div>
        <Button onClick={() => inputRef.current?.click()}>
          <Upload className="mr-2 h-4 w-4" /> Upload Photos
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {/* Drop zone */}
      <Card
        className="border-2 border-dashed p-12 text-center hover:border-primary hover:bg-primary/5 transition cursor-pointer"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); }}
        onDrop={(e) => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
      >
        <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
        <p className="font-semibold">Drop product photos here</p>
        <p className="text-sm text-muted-foreground mt-1">PNG / JPG up to 5MB each • Or paste with Ctrl+V</p>
      </Card>

      {/* Grid */}
      {items.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <ImageIcon className="h-16 w-16 mx-auto mb-3 opacity-40" />
          <p className="font-medium">No images yet</p>
          <p className="text-sm">Upload your first product photo above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {items.map((img) => (
            <Card key={img.id} className="overflow-hidden group relative">
              <div className="aspect-square bg-muted">
                <img src={img.dataUrl} alt={img.name} className="w-full h-full object-contain" />
              </div>
              <div className="p-3">
                <p className="text-sm font-medium truncate">{img.name}</p>
              </div>
              <button
                onClick={() => { removeLocalImage(img.id); toast.success("Removed"); }}
                className="absolute top-2 right-2 p-1.5 rounded-full bg-destructive text-destructive-foreground opacity-0 group-hover:opacity-100 transition"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
```

### 2c. Add paste-from-clipboard support

In the Library page, add a `useEffect` that listens for `paste` events on `document` and runs the same `handleFiles` pipeline using `e.clipboardData?.files`.

### 2d. Wire the same `addLocalImage` into:

- `components/product-lookup/ProductLookupDialog.tsx` (MyLibraryTab) — show `useLocalLibrary()` items, plus an Upload button that calls `addLocalImage`. Selecting an image fires `onSelect(img.dataUrl)` and closes the dialog.
- `components/inventory/ProductRow.tsx` — the "Add photo" button on each row uses the same upload pipeline and assigns the resulting dataUrl to that product's `image_url` in the local product state.

### 2e. Skip @imgly/background-removal for the demo

If the package is installed and used somewhere, **wrap its call in a try/catch and fall back to the raw image** on any failure. The model download is 40MB and may fail in the demo environment — silent fallback prevents broken uploads.

```ts
try {
  const cleaned = await removeBgClient(file);
  return cleaned;
} catch (e) {
  console.warn("BG removal skipped:", e);
  return file;
}
```

---

## FIX 3 — Login redirects to `/templates`, not `/inventory`

Find every place that redirects after auth and change destination:

- `components/auth/LoginForm.tsx` — change `window.location.href = "/inventory"` (or wherever) to `window.location.href = "/templates"`
- `components/auth/SignupForm.tsx` — change post-signup redirect to `/templates?welcome=1`
- `app/(app)/layout.tsx` — if there is logic that redirects from `/` or `/(app)` to a default page, send to `/templates`
- `middleware.ts` (if it exists) — same

Also: the templates page should be the default landing inside the app. Add `redirect("/templates")` to `app/(app)/page.tsx` if such a file exists.

---

## FIX 4 — Studio editor layout: no overlaps

### 4a. The yellow callout

Currently it positions over the canvas content. Move it to sit ABOVE the canvas as a normal-flow element:

In `components/studio/Canvas.tsx` or the studio page layout:

```tsx
<div className="flex flex-col h-full">
  <div className="mx-auto max-w-3xl w-full p-4">
    <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900 flex items-start gap-2">
      <Lightbulb className="h-4 w-4 mt-0.5 flex-shrink-0" />
      <span>Click on any text with a dashed underline to edit it directly.</span>
    </div>
  </div>
  <div className="flex-1 overflow-auto flex items-start justify-center p-6">
    {/* the canvas */}
  </div>
</div>
```

The callout must be a sibling to the canvas, never positioned absolutely on top of it.

### 4b. Three-column studio layout

In `components/studio/StudioLayout.tsx`, use a grid that doesn't allow column overlap:

```tsx
<div className="h-[calc(100vh-64px)] grid grid-cols-[72px_1fr_360px]">
  <ToolSidebar />
  <div className="flex flex-col min-w-0 overflow-hidden">
    {/* yellow callout + canvas */}
  </div>
  <RightPanel className="border-l overflow-y-auto" />
</div>
```

Key: `min-w-0` on the center column prevents the canvas from pushing the right panel offscreen. `overflow-hidden` on the center column keeps things in their lane.

### 4c. On viewports < 1024px

Hide the right panel; surface it via a "Settings" button in the studio top bar that opens it as a shadcn `Sheet` from the right. Tool sidebar becomes a horizontal bottom bar.

---

## FIX 5 — OfferBadgeSettings radio buttons

In `components/product-editor/OfferBadgeSettings.tsx`, replace any hand-rolled radio styling with shadcn `RadioGroup` rendered as three full-width cards in a row:

```tsx
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

<RadioGroup value={value} onValueChange={onChange} className="grid grid-cols-3 gap-3">
  {[
    { id: "percentage", label: "Percentage" },
    { id: "save",       label: "SAVE ₹" },
    { id: "custom",     label: "Custom" },
  ].map(opt => (
    <Label
      key={opt.id}
      htmlFor={opt.id}
      className="cursor-pointer rounded-lg border-2 px-4 py-3 text-center text-sm font-medium transition data-[state=checked]:border-primary data-[state=checked]:bg-primary/5"
    >
      <RadioGroupItem id={opt.id} value={opt.id} className="sr-only" />
      {opt.label}
    </Label>
  ))}
</RadioGroup>
```

The cards must be `grid-cols-3 gap-3` so they have proper spacing and never overlap.

---

## FIX 6 — Product card placeholders

Open `components/flyer-templates/_shared/ProductCard.tsx`. When `image_url` is falsy, render a clean colored placeholder with a Package icon — NEVER put the product name inside the image area.

```tsx
import { Package } from "lucide-react";

function ImageArea({ src, alt }: { src?: string | null; alt: string }) {
  if (src) return <img src={src} alt={alt} className="w-full h-full object-contain p-2" />;
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-muted to-muted/50 text-muted-foreground">
      <Package className="h-10 w-10 opacity-40" />
    </div>
  );
}
```

Product name renders BELOW the image area, in the card body — never on top of it.

---

## FIX 7 — Sidebar nav: "Templates" link goes to /templates

Confirm in `app/(app)/layout.tsx` (or wherever the sidebar nav is defined) that the Templates link is the FIRST and DEFAULT item. After login, the user lands on `/templates`.

---

## ACCEPTANCE CRITERIA (verify before declaring done)

1. Open `/studio/[any-flyer-id]` → click any product card → **EditProductDialog opens as a centered modal with a dark backdrop**, NOT inline. The canvas/right panel/sidebar are dimmed behind it. Clicking the backdrop or pressing Esc closes it.
2. Inside the dialog, the **Percentage / SAVE / Custom** radio buttons are three side-by-side cards with proper spacing, no overlap.
3. Visit `/library` → click **Upload Photos** → pick a JPG → it appears in the grid immediately. Refresh page → it's still there.
4. Drag-drop multiple images onto the Library dropzone → all appear in the grid.
5. Sign in (or click Continue on login form) → you land on `/templates`, not `/inventory`.
6. Visit `/studio/[id]` on a 1440px screen → no overlap between yellow callout, canvas, and right panel. Yellow callout sits ABOVE the canvas, not over it.
7. Product cards on every template with no image show a clean gray gradient placeholder with a Package icon centered, NOT the product name as gray text.
8. Open the Library dialog from the Studio (product card link icon → Product Lookup) → uploaded library images appear here too. Clicking one assigns it to the product.
9. `npm run build` succeeds with zero errors.
10. Take fresh screenshots of `/login`, `/templates`, `/studio/sample-id`, `/library`, `/inventory` — none have overlapping elements or visible placeholder text inside image areas.

---

## PROCESS RULES

- **Verify before edit.** Read each file before changing.
- **One commit per fix.** Six commits total, messages: `fix(modal): edit product dialog renders as overlay`, `fix(uploads): local-store image upload`, `fix(auth): redirect to /templates`, `fix(studio): no layout overlap`, `fix(ui): radio group spacing`, `fix(ui): clean product placeholders`.
- **Do not touch the backend.** No Supabase, no API routes. Sample data + localStorage only.
- **Do not add new features.** Anything not in this prompt is out of scope.
- **Report after each fix.** One line per fix: "Fix 1 done — EditProductDialog now uses Dialog/DialogContent."

Ship today.
