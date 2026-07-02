import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

describe("product catalog search migration", () => {
  it("adds the image_bank RPC, search indexes, and basket duplicate guard", () => {
    const migrationDir = join(process.cwd(), "supabase", "migrations")
    const sql = readdirSync(migrationDir)
      .filter((file) => file.endsWith(".sql"))
      .map((file) => readFileSync(join(migrationDir, file), "utf8"))
      .join("\n")

    expect(sql).toContain("create or replace function search_product_images")
    expect(sql).toContain("image_bank_search_text_trgm_idx")
    expect(sql).toContain("image_bank_search_vector_idx")
    expect(sql).toContain("basket_items_unique_image_bank_per_basket_idx")
    expect(sql).toContain("where image_bank_id is not null")
  })

  it("adds cache hierarchy indexes and cache invalidation notify triggers", () => {
    const migrationDir = join(process.cwd(), "supabase", "migrations")
    const sql = readdirSync(migrationDir)
      .filter((file) => file.endsWith(".sql"))
      .map((file) => readFileSync(join(migrationDir, file), "utf8"))
      .join("\n")

    expect(sql).toContain("templates_public_directory_idx")
    expect(sql).toContain("image_bank_search_fts_covering_idx")
    expect(sql).toContain("notify_cache_invalidation")
    expect(sql).toContain("templates_cache_invalidation_notify")
    expect(sql).toContain("image_bank_cache_invalidation_notify")
    expect(sql).toContain("my_library_images_cache_invalidation_notify")
  })

  it("ships a launch drift repair for image-bank public reads and product catalog columns", () => {
    const sql = readFileSync(
      join(process.cwd(), "supabase", "migrations", "20260702094500_launch_db_drift_repair.sql"),
      "utf8"
    )

    expect(sql).toContain("alter table public.image_bank enable row level security")
    expect(sql).toContain('drop policy if exists "public read image_bank" on public.image_bank')
    expect(sql).toContain("grant select on table public.image_bank to anon, authenticated")
    expect(sql).toContain("grant execute on function public.search_product_images")
    expect(sql).toContain("grant execute on function public.image_bank_facets()")
    expect(sql).toContain("alter table public.products add column if not exists barcode text")
    expect(sql).toContain("products_store_barcode_idx")
  })
})
