# Alphenta Flyer Studio Source Notes

This repository contains the `shelfsnap` Next.js app for Flyer Studio, a template-based supermarket and kirana flyer builder.

## Inventory-First Price Memory (deterministic, no AI)

- Store inventory is the price source. Prices entered once auto-fill next time; CSV import updates/creates
  inventory items. Key files: `lib/product-normalize.ts` (normalization + `namesMatch`),
  `lib/inventory-price-memory.ts` (`findInventoryMatch`/`lookupInventoryPrice`/`rememberInventoryPrice`),
  `lib/inventory-csv-import.ts` + `lib/inventory-csv-helpers.ts` (`buildImportPlan`, aliases, sample CSV).
- `components/baskets/BasketEditor.tsx` auto-fills on add and saves edits back on blur/save.
  `components/inventory/CsvImporter.tsx` merges against stored inventory and shows an import summary.
- Inventory persistence is localStorage (`lib/inventory-store.ts`,
  `shelfsnap_inventory_products_v1`); the Supabase `products` table carries forward-compat columns
  (`barcode`, `image_bank_id`, `price_source`, `last_price_updated_at`). Do NOT call AI for normal
  pricing, autofill, mapping, or matching. Never mutate global product-library/catalog prices.

## Product Direction

- Keep the editor a fast template-based flyer machine.
- Do not turn the editor into a freeform design tool.
- Do not introduce Fabric.js, Konva, or a new rendering engine.
- The core workflow is: choose template, load products, edit price/image quickly, export flyer.
- The target user is a non-technical supermarket or kirana owner who needs WhatsApp-ready and print-ready flyers without design complexity.

## App Surfaces

- Templates browser: `app/(app)/templates` and `components/templates-browser/*`.
- Studio editor: `app/(app)/studio/[flyerId]`, `components/editor/*`, and `components/editor/canvas/*`.
- Product lookup and image selection: `components/product-lookup/*`, `components/editor/product/*`, and `components/editor/panels/ImageEditor.tsx`.
- Local/static template catalog: `lib/sample-templates.ts` and related template helpers.
- Product image resolution: `lib/resolve-product-image.ts` and `lib/normalize-product-state.ts`.
- Supabase helpers: `lib/supabase/*`, `lib/supabase-templates.ts`, and API routes under `app/api/*`.

## Current Architecture Notes

- The editor uses React, Next.js App Router, Zustand store state, and HTML/CSS canvas capture.
- Export uses dynamic imports for `html-to-image` and `jspdf`; export preparation must not run on page load.
- Product card rendering is template/canvas DOM, not a canvas rendering engine.
- Local demo and fallback data remains important for development and unauthenticated preview.
- `NEXT_PUBLIC_DEV_PREVIEW=1` is a local preview escape hatch for production-mode editor QA without a Supabase session.

## Data Rules

- Do not create new template rows unless a task explicitly asks for that.
- Do not change existing template slugs unless explicitly requested.
- Do not touch production Supabase data during local coding tasks.
- Flyer-specific product edits must stay in flyer product state, not mutate inventory products.
- Product image priority is:
  1. `productState.custom_image_url`
  2. `productState.image_url`
  3. legacy nested override image fields
  4. `product.image_url`
  5. image bank match
  6. fallback generated sample image

## Designed Hero Asset Standard

- All designed hero images must be 16:9 landscape.
- Recommended resolution: 3660 x 2060 or 3840 x 2160.
- Minimum source size: 1920 x 1080.
- Do not upload 4:3, square, or portrait hero images because they will crop or look oversized in the flyer hero zone.
- Image generation prompt rule: "Create exactly one standalone 16:9 landscape supermarket flyer hero image. No store name, no phone, no address, no product grid, no footer. Keep important title/text inside the center-safe area with enough top/bottom margin."

## AI Lab Curated-Hero-First Flow (2026-06-16)

- The default AI Lab path is **curated-hero-first**, not live AI image generation. On basket select:
  detect the dominant supermarket category, show 3–6 matching curated hero templates, auto-select the
  best, and use curated hero image + basket products + AI-generated title/copy + matching palette, then
  Cook into the editor. No live AI image call is required.
- Curated heroes come from a self-contained, category-matched library (`lib/ai-lab/curated-heroes.ts`)
  with guaranteed coverage for personal care, snacks, daily staples, cleaning, fresh produce,
  dairy/breakfast, beverages, mixed hypermarket; festival grocery is a theme on mixed. Matching is
  category-strict and re-ranks within the category by occasion detected from the prompt.
- The basket decides the category; the prompt decides only occasion/theme/mood
  (`deriveBasketLockCategory` in `lib/ai-lab/prompt-builder.ts`). A personal-care basket auto-selects
  Personal Care even when the prompt is "Valentine's Day" — never Daily Staples.
- Live AI image generation is an opt-in **Beta**, OFF by default (`Generate custom AI hero image (Beta)`).
  A `Use curated hero instead` action keeps the curated fallback obvious; users are never forced onto a
  weak AI image.

## AI Lab Premium Image Rule

- AI Lab premium image generation must produce only standalone 16:9 supermarket flyer hero/header images.
- It must not generate the full flyer.
- Product grid and footer are rendered separately by the app.
- AI Lab hero prompts must use selected basket products as the primary source of truth before basket category/name and before the short user prompt.
- AI Lab hero prompts are built from a structured recipe: market instruction, basket category instruction, Alphenta house-style preset, user theme instruction, composition instruction, typography instruction, palette instruction, cleanup constraints, negative constraints, and the fixed 16:9 hero-only rule.
- AI Lab basket category detection must choose one dominant segment from selected products first: beauty/personal care, soap/shampoo/hygiene, snacks/biscuits, tea/coffee/breakfast, pantry staples, atta/rice/dal, oil/ghee, dairy/breakfast, cleaning/home care, fresh produce, beverages, festival grocery, monsoon essentials, or mixed hypermarket.
- AI Lab default market is India. Prompts should use Indian supermarket/kirana/hypermarket visual language and reject global/foreign supermarket looks, fake chain logos, and branded staff uniforms.
- AI Lab house-style presets are internal defaults inspired by the supplied Alphenta reference heroes: Flash Sale Grocery Energy, Beauty & Hygiene Premium Flash, and Super Savings Ride / Motion Hero. Presets guide quality and composition without locking out user-requested themes such as festive, luxury, cinematic, neon, minimal, seasonal, or premium retail.
- AI Lab hero prompts must stay category-consistent. Do not introduce unrelated supermarket categories unless the basket is truly mixed.
- AI Lab generated product visuals should use safe generic Indian FMCG pack/shelf/counter cues. Do not ask the image model to invent readable real/fake FMCG labels.
- AI Lab hero prompts must forbid third-party supermarket branding, store chain names, staff uniform logos, name tags, fake FMCG logos, prices, phone/address, QR codes, product grids, footers, watermarks, side borders, blank strips, duplicated products, unrelated categories, unreadable small text, and bad Devanagari text.
- AI Lab cleanup regeneration actions should pass structured reasons such as `basket_strict`, `no_brand_logos`, `products_only`, `less_clutter`, `indian_market_style`, `reference_style`, and `title_safe`, and store those reasons in local generated hero history.
- Future model-training data collection should retain selected basket products/categories, market, user prompt, internal prompt, house-style preset, generated image, accepted/rejected status, regenerate reason, and final cooked/exported outcome. Do not fine-tune in the app until that data pipeline is intentionally designed.
- If people are explicitly selected, they must wear plain unbranded clothing or aprons with no logos, no badges, and no store identity.
- Marathi/Hindi AI heroes should be text-free or minimal-text with a title-safe area; localized typography should be app-rendered later with real fonts.
- AI Lab generated heroes and all `hero_mode = "designed_image"` templates must default app-rendered headline, subheadline, and date-badge overlays off. The designed hero image may already contain title text; users can manually enable editable overlays later from the editor.
- AI Lab must preview the generated hero image inside AI Lab first. The editor handoff happens only after the user accepts the image and clicks `Cook into Alphenta Flyer Studio`.
- Regeneration and prompt-improvement controls belong in AI Lab before the flyer is assembled.
- AI Lab should return/apply a matching palette for app-rendered grid, product cards, price/discount badges, date badge, and footer colors.
- AI Lab generation UI should show an elapsed timer and reveal/skeleton state while waiting for a hero image, and should keep the previous image visible during regeneration.

## Verification Expectations

Before reporting completion for editor, template, image, export, or performance work, run the relevant focused tests plus:

- `npx tsc --noEmit`
- `npm run test`
- `npm run build`

Use production mode for performance-sensitive verification:

- `npm run build`
- `NEXT_PUBLIC_DEV_PREVIEW=1 npm run start`
