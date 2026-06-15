# Hero artwork - drop PNGs here

Filename rule: `{template-slug}.png` (lowercase, kebab-case).

Designed hero images must be **16:9 landscape**.

Recommended production dimensions:

- `3660 x 2060`
- `3840 x 2160`
- Any high-quality 16:9 image above 3000px wide

Minimum acceptable source: `1920 x 1080`.

Do not upload 4:3, square, or portrait hero images because they will crop or look oversized in the flyer hero zone.

Image generation prompt rule:

> Create exactly one standalone 16:9 landscape supermarket flyer hero image. No store name, no phone, no address, no product grid, no footer. Keep important title/text inside the center-safe area with enough top/bottom margin.

If a slug's PNG is missing, the renderer falls back to a Pollinations.ai-generated image so nothing breaks.

Naming examples:
- `monsoon-mega-savings.png`
- `weekend-big-deals.png`
- `fresh-fruits-veggies-fest.png`

To add a new template, add the PNG here and add a `TemplateDefinition` row in `lib/sample-templates.ts`.
