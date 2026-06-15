# Alphenta Flyer Studio Source Notes

This repository contains the `shelfsnap` Next.js app for Flyer Studio, a template-based supermarket and kirana flyer builder.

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

## AI Lab Premium Image Rule

- AI Lab premium image generation must produce only standalone 16:9 supermarket flyer hero/header images.
- It must not generate the full flyer.
- Product grid and footer are rendered separately by the app.
- AI Lab hero prompts must use selected basket products as the primary source of truth before basket category/name and before the short user prompt.
- AI Lab hero prompts must stay category-consistent. Do not introduce unrelated supermarket categories unless the basket is truly mixed.
- AI Lab generated product visuals should use safe generic Indian FMCG pack/shelf/counter cues. Do not ask the image model to invent readable real/fake FMCG labels.
- AI Lab hero prompts must forbid third-party supermarket branding, store chain names, staff uniform logos, name tags, fake FMCG logos, prices, phone/address, QR codes, product grids, footers, watermarks, side borders, blank strips, duplicated products, unrelated categories, unreadable small text, and bad Devanagari text.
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
