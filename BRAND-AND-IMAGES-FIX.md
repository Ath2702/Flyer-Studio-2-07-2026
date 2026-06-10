# BRAND + IMAGES FIX — paste into Codex, ship today

Three blocking issues for the live demo:
1. **Product name is wrong** — everywhere says "Alphenta Flyer Studio", should be **"Alphenta Flyer Studio"**.
2. **Alphenta logo is missing in most places** — exists at `public/logos/alphenta-logo.png` but the app uses text-only or no logo. Surface it everywhere.
3. **Sample products have no images** — every product slot shows a gray placeholder. Fix: give every sample product a real default image, and make sure the user can click any image to swap it with their own upload (the library upload from FIX-NOW-PROMPT already works for this — wire it everywhere).

Fix all three in this one pass. Do not touch backend, auth, or any working feature.

---

## FIX 1 — Rename "Flyer Studio" → "Flyer Studio" everywhere

Run a project-wide find/replace, case-sensitive, in **all** of these file types: `.tsx`, `.ts`, `.md`, `.mdx`, `.json`, `.html`, `.css`.

Patterns to replace:
- `Alphenta Flyer Studio` → `Alphenta Flyer Studio`
- `Flyer Studio` → `Flyer Studio`
- `flyer-studio` → `flyer-studio` (slugs, classNames)
- `flyerstudio` → `flyerstudio` (any single-word references)

Also update:
- `app/layout.tsx` metadata `title` → `"Alphenta Flyer Studio"`
- All page-level `metadata.title` exports
- `package.json` `"name"` stays as `"shelfsnap"` (internal codename — don't change)
- `README.md` — update headings
- Any social/OG meta tags

After replace, search the whole repo for `Flyer Studio` and `flyerstudio` to confirm zero matches remain.

---

## FIX 2 — Surface the Alphenta logo everywhere

The logo file is at `public/logos/alphenta-logo.png`. Use it via Next.js `<Image>` component (already imported elsewhere).

### 2a. Sidebar (in `app/(app)/layout.tsx`)

Replace the current sidebar header with:

```tsx
import Image from "next/image";

<div className="flex items-center gap-3 px-4 py-5 border-b border-sidebar-border">
  <div className="w-10 h-10 rounded-lg bg-black flex items-center justify-center flex-shrink-0">
    <Image
      src="/logos/alphenta-logo.png"
      alt="Alphenta"
      width={28}
      height={28}
      className="object-contain"
    />
  </div>
  <div className="min-w-0">
    <p className="font-bold text-sm leading-tight truncate">Alphenta Flyer Studio</p>
    <p className="text-xs text-sidebar-foreground/60 leading-tight">Supermarket flyer studio</p>
  </div>
</div>
```

### 2b. Auth showcase panel (`components/auth/AuthShowcase.tsx`)

At the top of the gradient panel:

```tsx
<div className="flex items-center gap-3 mb-12">
  <div className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
    <Image
      src="/logos/alphenta-logo.png"
      alt="Alphenta"
      width={32}
      height={32}
      className="object-contain brightness-0 invert"
    />
  </div>
  <span className="text-xl font-bold text-white">Alphenta Flyer Studio</span>
</div>
```

The `brightness-0 invert` makes the logo white on the red gradient — only do this if the logo is dark-on-transparent. If it's a colored logo that doesn't need inversion, drop those classes.

### 2c. Marketing landing (`app/page.tsx`)

Top-left of the hero nav:

```tsx
<Link href="/" className="flex items-center gap-2">
  <Image src="/logos/alphenta-logo.png" alt="Alphenta" width={32} height={32} />
  <span className="font-bold text-lg">Alphenta Flyer Studio</span>
</Link>
```

### 2d. Studio editor top bar

Tiny logo on the far left of the studio top bar, before the back arrow:

```tsx
<div className="flex items-center gap-2 pl-4 pr-2 border-r h-full">
  <Image src="/logos/alphenta-logo.png" alt="Alphenta" width={24} height={24} />
</div>
```

### 2e. Favicon and app icon

Copy `public/logos/alphenta-logo.png` to:
- `app/icon.png` (Next.js auto-uses this as favicon at all sizes)
- `app/apple-icon.png` (iOS home-screen icon)

Delete the placeholder `app/favicon.ico` if it exists, or leave it — `app/icon.png` takes precedence.

### 2f. PWA manifest (optional but nice)

Create `app/manifest.ts`:

```ts
import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Alphenta Flyer Studio",
    short_name: "Flyer Studio",
    description: "Supermarket flyers in 5 minutes",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ED1648",
    icons: [
      { src: "/logos/alphenta-logo.png", sizes: "any", type: "image/png" }
    ],
  };
}
```

---

## FIX 3 — Every product has a real default image

Strategy: use **Pollinations.ai** (free, no API key, no rate limit for normal use) to generate product photography on-demand. Each sample product gets an image URL that's a Pollinations prompt. Fast first paint thanks to browser caching and a stable `seed` per product.

### 3a. Create `lib/sample-images.ts`

```ts
/**
 * Generate a stable image URL for any product name using Pollinations.ai.
 * Free, no key, returns 400×400 PNG of the named item on a clean background.
 * The seed is derived from the name so the same product always gets the same image.
 */
export function getProductImageUrl(name: string, opts?: { width?: number; height?: number }): string {
  const width = opts?.width ?? 400;
  const height = opts?.height ?? 400;
  const seed = stableSeed(name);
  const prompt = encodeURIComponent(
    `${name}, professional product photography, single item centered, clean white background, soft studio lighting, high detail, sharp focus`
  );
  return `https://image.pollinations.ai/prompt/${prompt}?width=${width}&height=${height}&nologo=true&seed=${seed}`;
}

function stableSeed(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) - hash) + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % 1_000_000;
}
```

### 3b. Update `lib/sample-data.ts`

Every product in `sampleProducts` (and any other sample lists used by pages) must have `image_url: getProductImageUrl(name)`.

Example block to ensure exists:

```ts
import { getProductImageUrl } from "./sample-images";

export const sampleProducts: Product[] = [
  { id: "p1",  name: "Fresh Tomato",   category: "vegetables", sale_price: 45,  regular_price: 60,  unit: "1 kg",   sku: "TOMATO",         image_source: "sample", image_url: getProductImageUrl("Fresh Tomato") },
  { id: "p2",  name: "Onion",          category: "vegetables", sale_price: 34,  regular_price: 48,  unit: "1 kg",   sku: "ONION",          image_source: "sample", image_url: getProductImageUrl("Onion") },
  { id: "p3",  name: "Potato",         category: "vegetables", sale_price: 25,  regular_price: 36,  unit: "1 kg",   sku: "POTATO",         image_source: "sample", image_url: getProductImageUrl("Potato") },
  { id: "p4",  name: "Amul Butter",    category: "dairy",      sale_price: 265, regular_price: 295, unit: "500g",   sku: "AMUL-BUTTER",    image_source: "sample", image_url: getProductImageUrl("Amul Butter") },
  { id: "p5",  name: "Amul Gold Milk", category: "dairy",      sale_price: 65,  regular_price: 70,  unit: "1 L",    sku: "AMUL-MILK-1L",   image_source: "sample", image_url: getProductImageUrl("Amul Gold Milk carton") },
  { id: "p6",  name: "Paneer 200g",    category: "dairy",      sale_price: 92,  regular_price: 110, unit: "200g",   sku: "PANEER-200G",    image_source: "sample", image_url: getProductImageUrl("Paneer block 200g") },
  { id: "p7",  name: "Basmati Rice",   category: "staples",    sale_price: 649, regular_price: 760, unit: "5 kg",   sku: "BASMATI-RICE",   image_source: "sample", image_url: getProductImageUrl("Basmati Rice bag 5kg") },
  { id: "p8",  name: "Atta 5kg",       category: "staples",    sale_price: 299, regular_price: 340, unit: "5 kg",   sku: "ATTA-5KG",       image_source: "sample", image_url: getProductImageUrl("Wheat Atta flour bag 5kg") },
  { id: "p9",  name: "Sunflower Oil",  category: "oil",        sale_price: 164, regular_price: 190, unit: "1 L",    sku: "SUNFLOWER-OIL",  image_source: "sample", image_url: getProductImageUrl("Sunflower Oil bottle 1 litre") },
  { id: "p10", name: "Maggi Noodles",  category: "snacks",     sale_price: 48,  regular_price: 56,  unit: "pack",   sku: "MAGGI-NOODLES",  image_source: "sample", image_url: getProductImageUrl("Maggi 2-minute noodles pack") },
  { id: "p11", name: "Lay's Classic",  category: "snacks",     sale_price: 32,  regular_price: 40,  unit: "pack",   sku: "LAYS-CLASSIC",   image_source: "sample", image_url: getProductImageUrl("Lays classic salted chips pack") },
  { id: "p12", name: "Coca-Cola",      category: "beverages",  sale_price: 39,  regular_price: 45,  unit: "750ml",  sku: "COCA-COLA",      image_source: "sample", image_url: getProductImageUrl("Coca Cola bottle 750ml") },
  { id: "p13", name: "Surf Excel",     category: "household",  sale_price: 219, regular_price: 250, unit: "1 kg",   sku: "SURF-EXCEL",     image_source: "sample", image_url: getProductImageUrl("Surf Excel detergent pack 1kg") },
  { id: "p14", name: "Harpic 1L",      category: "household",  sale_price: 184, regular_price: 215, unit: "1 L",    sku: "HARPIC-1L",      image_source: "sample", image_url: getProductImageUrl("Harpic toilet cleaner 1 litre") },
  { id: "p15", name: "Colgate 200g",   category: "personal",   sale_price: 129, regular_price: 150, unit: "200g",   sku: "COLGATE-200G",   image_source: "sample", image_url: getProductImageUrl("Colgate toothpaste 200g tube") },
  { id: "p16", name: "Eggs Tray (30)", category: "dairy",      sale_price: 179, regular_price: 210, unit: "30 pcs", sku: "EGGS-TRAY-30",   image_source: "sample", image_url: getProductImageUrl("Tray of 30 white eggs") },
  { id: "p17", name: "Banana",         category: "fruits",     sale_price: 49,  regular_price: 60,  unit: "1 dozen",sku: "BANANA",         image_source: "sample", image_url: getProductImageUrl("Bunch of yellow bananas") },
  { id: "p18", name: "Apple",          category: "fruits",     sale_price: 149, regular_price: 180, unit: "1 kg",   sku: "APPLE",          image_source: "sample", image_url: getProductImageUrl("Red apple single fruit") },
  { id: "p19", name: "Watermelon",     category: "fruits",     sale_price: 35,  regular_price: 50,  unit: "1 kg",   sku: "WATERMELON",     image_source: "sample", image_url: getProductImageUrl("Whole watermelon green") },
  { id: "p20", name: "Salmon Fillet",  category: "seafood",    sale_price: 499, regular_price: 599, unit: "500g",   sku: "SALMON",         image_source: "sample", image_url: getProductImageUrl("Fresh raw salmon fillet 500g") },
];
```

If any existing sample list lacks these fields, fill them in following the same pattern.

### 3c. Update `ProductCard` and all template image rendering

In `components/flyer-templates/_shared/ProductCard.tsx` (and any inline product-card rendering inside individual templates), the image area must:

1. **Always render an `<img>` if `image_url` is truthy** (no exceptions for `image_source === "sample"`).
2. **Lazy-load** with a soft skeleton background while Pollinations generates the image on first request:

```tsx
function ProductImage({ src, alt }: { src?: string | null; alt: string }) {
  const [loaded, setLoaded] = React.useState(false);
  if (!src) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-muted to-muted/50 text-muted-foreground">
        <Package className="h-10 w-10 opacity-40" />
      </div>
    );
  }
  return (
    <div className="relative w-full h-full">
      {!loaded && (
        <div className="absolute inset-0 bg-gradient-to-br from-muted to-muted/50 animate-pulse" />
      )}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; setLoaded(true); }}
        className={`w-full h-full object-contain p-2 transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
      />
    </div>
  );
}
```

Apply this same pattern to:
- Inventory page row image cell
- Library page image cards (when displaying sample-data images, not local uploads)
- Studio canvas product cards
- Product Lookup dialog result thumbnails

### 3d. Hover affordance — "Change image" on every product image

On every product card in the studio canvas, when the user hovers the IMAGE area, show a subtle dark overlay with text "Click to change image". Clicking the image opens the existing `ProductLookupDialog` (or directly the upload flow) so the user can swap it.

```tsx
<button
  onClick={() => onSwapImage(product.id)}
  className="absolute inset-0 bg-black/0 hover:bg-black/40 transition flex items-center justify-center text-white opacity-0 hover:opacity-100"
>
  <span className="flex items-center gap-2 bg-black/60 px-3 py-1.5 rounded-md text-sm font-medium">
    <ImageIcon className="h-4 w-4" /> Change image
  </span>
</button>
```

Make sure the button is positioned absolute over only the image area, not the whole card (so the user can still edit text and use the other 4 action icons in the corner).

### 3e. Allow `image.pollinations.ai` as a Next.js image host

If anywhere in the codebase uses `next/image` (Next.js `<Image>` component) to render product images, add Pollinations to `next.config.mjs`:

```js
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "image.pollinations.ai" },
      { protocol: "https", hostname: "cdn.jsdelivr.net" },
    ],
  },
};
export default nextConfig;
```

Standard `<img>` tags don't need this — only `next/image`. Most product images can stay as plain `<img>` for simplicity since they're external URLs and we want zero Vercel image-optimization cost.

---

## ACCEPTANCE CRITERIA

1. Searching the repo for `Flyer Studio` returns **zero matches** (in `.tsx`, `.ts`, `.md`, `.json`).
2. Every screen showing the brand name shows **Alphenta Flyer Studio**.
3. The Alphenta logo is visible in: sidebar header, auth showcase panel, marketing landing nav, studio editor top bar. The favicon also shows it (tab icon in browser).
4. Visit `/inventory` — every row has a real product photo loaded from Pollinations (may show a brief pulsing skeleton while loading first time).
5. Visit `/templates` → click any template → studio opens with the flyer already populated with real product images, not gray placeholders.
6. Hover any product image in the studio canvas — a dark overlay appears with "Change image" text. Clicking opens the Product Lookup dialog.
7. Open Library page — uploaded images grid renders correctly with `<img>` showing the dataUrl thumbnails.
8. `npm run build` succeeds with zero errors.
9. Take a screenshot of `/studio/[any-flyer-id]` — the flyer canvas looks COMPLETE with real product images, the user could plausibly ship this flyer right now.

---

## PROCESS RULES

- **Don't break anything that already works.** The FIX-NOW-PROMPT changes (modal dialog, library upload, login redirect, layout, radio buttons, placeholders) must still work.
- **Three commits:** `chore: rename Flyer Studio to Flyer Studio`, `feat(brand): surface Alphenta logo everywhere`, `feat(images): default product images via Pollinations + change-image affordance`.
- **Report each fix:** one-line summary per section after commit.

Ship today.
