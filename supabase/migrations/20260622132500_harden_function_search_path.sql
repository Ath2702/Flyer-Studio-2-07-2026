-- Pin search_path on existing SECURITY-relevant functions (Supabase advisor WARN:
-- function_search_path_mutable). A mutable search_path lets a caller's session
-- search_path influence unqualified name resolution inside the function. Pinning it
-- to `public` is the recommended hardening. Newer functions (search_product_images,
-- image_bank_facets) already set this; these three pre-date that convention.
--
-- Additive + reversible (re-running the original definitions resets it). No behavior
-- change for normal callers.

alter function public.image_bank_compose_search_text(text, text, text, text, text, text, text[])
  set search_path = public;

alter function public.image_bank_set_catalog_fields()
  set search_path = public;

alter function public.basket_items_touch_updated_at()
  set search_path = public;
