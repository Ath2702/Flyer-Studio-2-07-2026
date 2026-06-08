# PIVOT PROMPT — drop paid image services, keep zero monthly cost

Paste this into Codex CLI as a single task. This patches the project to remove all paid third-party image dependencies. **Run this AFTER `RESUME-PROMPT.md` is complete and the app is styled correctly.**

---

## GOAL

Eliminate two paid dependencies from ShelfSnap:
1. **remove.bg API** ($9/mo) — replaced with free, in-browser background removal that runs on the user's device using an open-source ML model.
2. **300-PNG global image bank** ($50–$100 sourcing cost) — replaced with the supermarket owner's own image library, populated by uploading photos or pasting screenshots.

The product still works exactly the same from the owner's point of view — actually better, because they can paste a screenshot from their phone instead of going through an upload dance.

---

## CHANGE 1 — Replace remove.bg with browser-side background removal

### 1a. Install the open-source model package

Run:
```
npm install @imgly/background-removal
```

This is MIT-licensed, free forever, runs in the browser using TensorFlow.js. The model (~40 MB) downloads once on first use and is then cached by the browser.

### 1b. Create `lib/bg-removal.ts`

```ts
"use client";
import { removeBackground } from "@imgly/background-removal";

/**
 * Remove the background of an image entirely in the browser.
 * Returns a Blob (PNG with transparent background) — no server, no API key, no per-image cost.
 */
export async function removeBgClient(input: File | Blob | string): Promise<Blob> {
  return removeBackground(input, {
    output: { format: "image/png", quality: 0.9 },
    // Show progress in console; UI hooks can wrap with onProgress
  });
}

export function blobToObjectUrl(blob: Blob): string {
  return URL.createObjectURL(blob);
}
```

### 1c. Delete the server route

Delete `app/api/remove-bg/route.ts` entirely. Nothing should reference it.

### 1d. Update `.env.example`

Remove the `REMOVE_BG_API_KEY` line. The project no longer needs it.

### 1e. Wire it into the upload flow

In `components/product-lookup/MyLibraryTab.tsx` (and any other upload UI like inventory row "Upload photo"):
- After file selection, show a toggle: **"Remove background automatically"** (default ON)
- If ON, call `removeBgClient(file)` and use the returned blob for upload
- If OFF, upload the original file as-is
- Show a small progress bar / spinner with text "Removing background… (one-time model download)" on first use; subsequent uses are fast
- Catch errors → fall back to original file + toast "Couldn't remove background — using original photo"

---

## CHANGE 2 — Drop the global image bank, make My Library the only source

### 2a. Simplify `ProductLookupDialog.tsx`

Currently two tabs: **Search Products** (global image_bank) and **My Library** (per-store).

Change to: **single panel** showing only My Library. No tabs.

If My Library is empty for this store, show an empty state inside the dialog:
- Big illustration / icon (Image lucide icon)
- Heading: "Add your first product photo"
- Body: "Take a photo of any product in your store, or paste a screenshot from your phone."
- Two buttons: **Upload Photo** (file picker) and **Paste Screenshot** (uses `navigator.clipboard.read()` to grab clipboard image)

### 2b. Add paste-from-clipboard support

Anywhere we accept image upload (My Library, inventory row "Upload photo"), wire `Ctrl+V` / `Cmd+V` to read the clipboard image and run it through the same upload pipeline. This is the killer feature for non-tech users:

```ts
// in the upload component
useEffect(() => {
  const handler = async (e: ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) await handleUpload(file);
        e.preventDefault();
        return;
      }
    }
  };
  document.addEventListener("paste", handler);
  return () => document.removeEventListener("paste", handler);
}, []);
```

Also add a visible **"Paste Screenshot (Ctrl+V)"** button that calls `navigator.clipboard.read()` for users who don't know the keyboard shortcut. Wrap in try/catch; if browser blocks clipboard access, show toast "Press Ctrl+V to paste your screenshot".

### 2c. Add bulk drag-drop upload to the Library page

`app/(app)/library/page.tsx` should accept multiple files dropped at once:
- Drag-drop area covers most of the page
- On drop, queue all files, process them one by one
- For each: optional bg-remove, upload to `store-uploads` bucket, insert `my_library_images` row
- Show per-file progress with thumbnails as they finish
- Owner can dump 20 product photos in one go

### 2d. Make image matching gracefully degrade

In `lib/matching.ts`, if the global `image_bank` is empty (which it will be), `matchProductsToImages` should:
- Still query the table (could be populated later)
- ALSO query the store's `my_library_images` and fuzzy-match against those
- If still no match, return `null` (UI shows the gray "Upload photo" placeholder on that product card)

Update `/api/match-images/route.ts` to use this updated function.

### 2e. Update the inventory CSV import flow

Currently after import, the app calls `/api/match-images` to auto-attach images. With no global bank, this will mostly return no matches for a new store. Update the post-import banner to be helpful:

- Before: "143 products added · 121 matched · 22 need review"
- After: "143 products added. Add photos as you go — open the Library to upload in bulk, or upload from each product row."
- Add a CTA: **"Bulk Upload Photos →"** that goes to `/library`

### 2f. Inventory row improvement

In `components/inventory/ProductRow.tsx`, the image cell shows:
- The product's `image_url` if set
- Otherwise: a clickable gray box with camera icon + "Add photo"
- Click → opens a small upload popover (same pipeline: file picker + paste support + bg removal toggle)

### 2g. Studio: when a product has no image, prompt to upload right in the canvas

In the studio editor, if a product card has `image_url === null`, render the gray placeholder with a small "Click to add photo" affordance. Clicking it opens the same upload pipeline (file or paste), then auto-assigns the resulting image to the product without leaving the studio.

---

## CHANGE 3 — Clean up references to the deleted bank

### 3a. `scripts/seed-image-bank.ts`

Replace contents with a stub that just prints:
```
console.log("Image bank seeding is disabled. ShelfSnap uses each store's My Library instead.");
```

(Don't delete the file — leaves a hook in case you want to add a stock pack later.)

### 3b. `supabase/seed.sql`

Remove the `INSERT INTO image_bank ...` block. Keep the table (it stays empty). The `templates` insert block stays.

### 3c. `image-bank-assets/`

Delete this folder if it exists.

### 3d. README.md

Replace the "Sourcing the image bank" section with:

> ## How images work
> Each store owns their own image library. Owners add product photos by:
> - Uploading from their computer (single or bulk drag-drop)
> - Pasting screenshots (Ctrl+V) — works great with phone screenshots sent via WhatsApp
> - Taking a photo via the product row "Add photo" button
>
> Backgrounds are removed automatically in the browser using a free open-source model. No paid API.

---

## CHANGE 4 — Settings polish

In `app/(app)/store/page.tsx`, add a new section "Image preferences":
- **Remove backgrounds automatically** toggle (default ON, persisted on store row — add column `auto_remove_bg boolean default true` to `stores` table; ship a small migration in `supabase/migrations/`)
- Sub-text: "Backgrounds are removed in your browser, free."

---

## ACCEPTANCE CRITERIA

1. `npm run build` succeeds with no references to `remove.bg` or `REMOVE_BG_API_KEY`.
2. `npm test` passes.
3. Visiting `/library` on a fresh store shows empty state + Upload + Paste Screenshot buttons.
4. Pasting an image from clipboard onto the Library page uploads it and shows a thumbnail.
5. Drag-dropping 3+ images at once onto Library queues them and processes one by one.
6. With "Remove background automatically" ON, uploaded image appears with transparent background after a short processing delay.
7. With the toggle OFF, the original image is uploaded as-is.
8. Inventory page: products with no image show "Add photo" placeholder; clicking it opens the upload popover.
9. Studio editor: product card with no image is clickable to upload in-place.
10. Search bar in `ProductLookupDialog` searches My Library only — no global image_bank reference remains in the UI.

---

## PROCESS RULES

- Verify each file before editing — don't recreate components from scratch.
- Commit after each Change (1, 2, 3, 4) with messages like `feat: client-side bg removal`, `feat: paste screenshot + bulk upload`, `chore: drop global image bank`, `feat: store-level image prefs`.
- Don't break the styled UI from RESUME-PROMPT.md — every new piece uses shadcn components + Tailwind classes.

Ship it.
