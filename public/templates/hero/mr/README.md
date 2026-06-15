# Marathi hero images (`templates/hero/mr/`)

This folder holds the **Marathi** flyer hero images, stored separately from the English
heroes in `templates/hero/`. It is the local mirror of the Supabase `header-images-mr`
public bucket (English uses `header-images-en`). See `HERO_BUCKET_BY_LANGUAGE` in
`lib/template-assets.ts`.

Each Marathi template variant (`<group>-mr`) resolves its hero from
`/templates/hero/mr/<group>.png`.

## ⚠️ These are placeholders

The PNGs currently here are **copies of the English heroes**, seeded so Marathi cards and
the editor render cleanly until real Marathi artwork is produced. Replace each file with a
genuine Marathi-designed hero of the same name (e.g. `weekend-big-deals.png`).

Hero images must **not** bake in store name, logo, phone/WhatsApp, address, product grid, or
footer — those stay dynamic from Store Settings.

If a Marathi hero is missing at runtime, the Templates card and editor fall back to the
English hero so customers never see a broken image, and a dev-only console warning fires.

## Designed hero asset standard

All designed hero images must be **16:9 landscape**. Recommended resolution: `3660 x 2060`
or `3840 x 2160`; minimum: `1920 x 1080`. Do not upload 4:3, square, or portrait hero
images because they will crop or look oversized in the flyer hero zone.

Image generation prompt rule:

> Create exactly one standalone 16:9 landscape supermarket flyer hero image. No store name, no phone, no address, no product grid, no footer. Keep important title/text inside the center-safe area with enough top/bottom margin.
