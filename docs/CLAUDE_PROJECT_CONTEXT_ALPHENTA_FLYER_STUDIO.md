# Claude Project Context: Alphenta Flyer Studio

Use this file as the tracked project context for future Codex or Claude sessions.

## Read First

For every new Codex or Claude session, read these tracked docs before changing code or planning implementation:

- `docs/ALPHENTA_FLYER_STUDIO_SOURCE.md`
- `docs/CLAUDE_PROJECT_CONTEXT_ALPHENTA_FLYER_STUDIO.md`
- `docs/PROJECT_STATUS.md`
- `docs/PROGRESS.md`

Root-level `PROGRESS.md` may exist locally for private notes and long historical logs, but it is gitignored and should not be the only source of truth. Use `docs/PROGRESS.md` as the tracked rolling progress summary.

## Inventory-First Price Memory (2026-06-15)

- Store inventory holds store-specific price (sale price, MRP, unit, SKU/barcode, category); the global
  library/image-bank is product identity only and must never have its prices mutated.
- A valid price entered once in a basket is remembered on inventory and auto-fills next time; CSV import
  merges (update/create/skip-invalid) with a summary. All deterministic — no AI for pricing, autofill,
  column mapping, or product matching.
- Files: `lib/product-normalize.ts`, `lib/inventory-price-memory.ts`, `lib/inventory-csv-import.ts`,
  `lib/inventory-csv-helpers.ts`, `components/baskets/BasketEditor.tsx`,
  `components/inventory/CsvImporter.tsx`. Inventory persists in localStorage today; Supabase `products`
  has forward-compat columns (migration `2026_06_inventory_price_memory.sql`).

## Working Principles

- Do not add features during cleanup tasks.
- Do not redesign UI unless the prompt explicitly asks for design work.
- Do not touch production DB data from local tasks.
- Prefer small fixes that preserve existing architecture.
- Keep editor interactions fast and predictable.
- Preserve category filters, badges, language chips, card layout, and existing template behavior unless the task explicitly changes them.
- Avoid broad refactors in the dirty worktree. There may be unrelated local changes.

## Important Recent Work

- Product template preview/hero image overrides were fixed for selected existing templates.
- Product image update flow was fixed end to end:
  - picker selection updates canvas immediately,
  - upload stores flyer-specific `custom_image_url`,
  - save and reload preserve overrides,
  - reset removes flyer-specific overrides,
  - export includes updated product images.
- Performance recovery was completed:
  - studio route first-load JS reduced,
  - template card thumbnails optimized,
  - heavy editor interactions lazy-loaded,
  - canvas-heavy sliders throttled,
  - export still works.
- Full test suite cleanup was performed after performance work so `npm run test` can pass fully.

## Known Guardrails

- Keep `html-to-image` and `jspdf` dynamically imported inside export handlers.
- Keep product lookup and edit modals lazy-loaded where possible.
- Keep `react-rnd` loaded only for grid edit behavior.
- Keep Color panel code split so color picker controls load only for the Colors tool.
- RightPanel should render only one active panel by `activeTool`.
- ProductCard is memoized and should not re-render for unrelated right-panel state.
- Use fixed-size/aspect-ratio image containers to avoid layout shift.
- Use eager loading only for the editor hero image or first visible critical assets.
- All designed hero images must be 16:9 landscape. Recommended resolution: 3660 x 2060 or 3840 x 2160. Minimum: 1920 x 1080. Do not upload 4:3, square, or portrait hero images because they will crop or look oversized in the flyer hero zone.
- Hero generation prompt rule: "Create exactly one standalone 16:9 landscape supermarket flyer hero image. No store name, no phone, no address, no product grid, no footer. Keep important title/text inside the center-safe area with enough top/bottom margin."
- **Curated-hero-first (2026-06-16):** the default AI Lab path uses curated, category-matched hero templates, not live AI image generation. On basket select, auto-detect the dominant category (`deriveBasketLockCategory`), show 3–6 matching curated heroes (`matchCuratedHeroes` in `lib/ai-lab/curated-heroes.ts`), auto-select the best, and Cook using curated hero + basket products + AI title/copy + matching palette. Live AI image generation is an opt-in **Beta**, OFF by default (`Generate custom AI hero image (Beta)`), with a `Use curated hero instead` fallback after a weak/broken image. The basket decides the category and the prompt only decides occasion/theme — a personal-care basket auto-selects Personal Care even for a "Valentine's Day" prompt (never Daily Staples). Curated matching is category-strict (no cross-category leaks) with guaranteed >=3-hero coverage per category and flagged mixed fallbacks for under-covered categories.
- AI Lab premium image generation must produce only standalone 16:9 supermarket flyer hero/header images. It must not generate the full flyer. Product grid and footer are rendered separately by the app.
- AI Lab image prompts must use selected basket products as the primary source of truth, then basket category/name, then the short user prompt. A vague prompt must not override a clear beauty, snacks, oil/ghee, dairy, pantry, cleaning, festival, monsoon, or mixed basket.
- AI Lab prompt construction must remain structured: selected basket products and dominant category first, India market localization second, Alphenta house-style preset and direction controls next, then user theme/style, then seasonal context.
- Default AI Lab market is India. Prompts should use Indian supermarket/kirana/hypermarket visual language and avoid global/foreign supermarket aesthetics, fake chain branding, fake store logos, and branded staff uniforms.
- AI Lab must use internal Alphenta house-style presets as strong defaults, not limitations: Flash Sale Grocery Energy, Beauty & Hygiene Premium Flash, and Super Savings Ride / Motion Hero. User style prompts can change mood, palette, lighting, and theme, but not the basket category.
- Cleanup regeneration controls should pass structured reasons into prompts and local history: `basket_strict`, `no_brand_logos`, `products_only`, `less_clutter`, `indian_market_style`, `reference_style`, and `title_safe`.
- AI Lab image prompts must forbid third-party supermarket/store branding, fake or real chain names, staff uniform logos/name tags, fake FMCG logos, readable invented product labels, prices, phone/address, QR codes, product grids, footers, watermarks, side borders, blank strips, duplicated products, unrelated categories, unreadable text, and bad Devanagari text.
- AI Lab product visuals should be generic Indian FMCG-style pack shapes, shelves, counters, baskets, and category mood cues. Actual real product names/images remain app-rendered separately.
- If AI Lab people visuals are explicitly selected, use plain unbranded clothing/aprons only.
- Marathi/Hindi AI heroes should avoid direct Devanagari text rendering; use text-free/minimal hero art with a safe area for app-rendered localized typography.
- AI Lab generated heroes and all `hero_mode = "designed_image"` templates default app headline/subheadline/date overlays off to avoid duplicate text on designed hero artwork. Editable overlays can still be manually enabled later in the editor.
- AI Lab premium image flow is preview-first: generate the hero in AI Lab, let the user regenerate/improve/accept it, then assemble/open Studio only after `Cook into Alphenta Flyer Studio`.
- AI Lab should show a generation timer/reveal skeleton while waiting and keep the previous generated image visible during regeneration.
- AI Lab generated palette values should drive app-rendered grid, card, badge, date, and footer colors so the non-image parts match the hero.
- Future training/fine-tuning path: collect selected basket products/categories, market, user prompt, internal prompt, house-style preset, generated image, accepted/rejected status, regenerate reason, and final cooked/exported outcome. Do not fine-tune now.

## Useful Commands

- `npm run test`
- `npx tsc --noEmit`
- `npm run build`
- `npm run start`
