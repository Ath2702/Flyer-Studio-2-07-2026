# Cache Phase 3B: Thumbnail Usage and Export Warming

## Implemented

- Image-bank display surfaces now carry `thumb_url` alongside the full `image_url`.
- Product Lookup cards, Product Lookup selected rows, product autocomplete, and basket editor cards prefer `thumb_url` for display when it is present.
- Selected products still preserve full-quality `image_url` for editor canvas rendering and export.
- `/api/image-bank/library` now includes `thumb_url` in the selected image-bank fields while staying wrapped in `withNoStore`.
- Template card preview helpers now separate preview-role URLs from editor/export hero URLs.
- Template preview safety rejects signed, authenticated, store, owner, upload, private, and user-looking storage URLs.
- Export image preflight now redacts risky/private URLs in diagnostics.
- Export image warming now attempts only `public_safe`, `same_origin`, and `data_url` images, uses no credentials, applies a short timeout, and never blocks export completion.
- Storage/CDN cache helper logic now documents auditable recommendations for system/public image-bank thumbnail paths, versioned filenames, and `cacheControl`.

## Thumbnail Usage Rules

- Display-only UI may use `thumb_url || image_url`.
- Editor canvas, product state overrides, and export must keep using full `image_url`.
- `thumb_url` may be stored as a separate basket item field, but it must not replace `image_url`.
- Image-bank search, facets, and library responses remain private/no-store HTTP responses.
- `image_bank` remains mixed-risk unless a row/path is clearly system/public.

## Export Warming Rules

- Warmable risks: `public_safe`, `same_origin`, `data_url`.
- Skipped risks: `private_or_unknown`, `external`, `cors_risk`, `missing`, signed storage URLs, authenticated storage URLs.
- Warming uses `new Image()` with `crossOrigin = "anonymous"`.
- Warming does not send credentials.
- Failures and timeouts are logged only as redacted development diagnostics.
- Export continues even when warming fails or times out.

## Public/Private Image Rules

- Long cache is only appropriate for versioned public preview or thumbnail filenames.
- Mutable public header image paths stay short-cache.
- Owner uploads, store uploads, signed URLs, authenticated storage URLs, baskets, flyers, inventory, billing, credits, auth, store profile, and user-specific data must not receive public/shared cache.
- `store-uploads` and owner/upload/private-looking paths classify as unsafe/private for export and preview cache decisions.
- The system image-bank thumbnail convention is `system/thumbs/{slug}-{hash}.webp`.

## Storage/CDN Helper Notes

- `IMAGE_BANK_IMMUTABLE_THUMBNAIL_CACHE_CONTROL = "31536000"` is recommended only for versioned system/public thumbnail paths.
- `IMAGE_BANK_MUTABLE_PUBLIC_CACHE_CONTROL = "3600"` is recommended for mutable system/public image-bank assets.
- The helper is non-destructive code only. It does not modify bucket policies, run migrations, or update Supabase objects by itself.
- `scripts/seed-image-bank.ts` now declares short cache metadata for system seed uploads when the script is intentionally run.

## Phase 3C Remaining Work

- Generate and backfill real normalized thumbnails for all verified system image-bank rows.
- Move future system originals under an explicit `system/` storage prefix.
- Add an audited one-off storage metadata report for deployed Supabase objects.
- Consider a dedicated `template-previews` bucket/object pipeline for versioned 640px card previews.
- Measure Supabase Storage cache hit ratio from Logs Explorer after deployment.

## Risks and Rollback

- Risk: a valid public asset with a conservative-looking path may be skipped or warned.
  Rollback: loosen only the path classifier test case for that verified public convention.
- Risk: export warming adds a small delay before capture.
  Rollback: lower the warmup timeout or remove the `warmExportImages` call; export decode waiting remains intact.
- Risk: thumbnails could be stale if mutable filenames are used.
  Rollback: use full `image_url` display fallback until versioned thumbnails are generated.
- Risk: future code could accidentally save thumbnails over export images.
  Rollback: keep tests around `toProductPick`, basket payloads, and autocomplete fill behavior as the guardrail.
