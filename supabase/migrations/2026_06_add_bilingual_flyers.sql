ALTER TABLE flyers
  ADD COLUMN IF NOT EXISTS language text DEFAULT 'en' CHECK (language IN ('en', 'mr')),
  ADD COLUMN IF NOT EXISTS copy_overrides jsonb DEFAULT '{}'::jsonb;

ALTER TABLE stores
  ADD COLUMN IF NOT EXISTS name_mr text,
  ADD COLUMN IF NOT EXISTS tagline text,
  ADD COLUMN IF NOT EXISTS tagline_mr text,
  ADD COLUMN IF NOT EXISTS address_mr text,
  ADD COLUMN IF NOT EXISTS default_language text DEFAULT 'en' CHECK (default_language IN ('en', 'mr'));

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS name_mr text,
  ADD COLUMN IF NOT EXISTS unit_mr text,
  ADD COLUMN IF NOT EXISTS category_mr text;

ALTER TABLE my_library_images
  ADD COLUMN IF NOT EXISTS name_mr text;
