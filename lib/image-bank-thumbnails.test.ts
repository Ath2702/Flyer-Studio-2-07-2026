import { describe, expect, it } from "vitest"

import {
  deriveSupabaseImageBankThumbnailUrl,
  resolveImageBankThumbnailUrl,
} from "@/lib/image-bank-thumbnails"

describe("image-bank thumbnail URL helpers", () => {
  it("derives a rendered WebP thumbnail URL from a public Supabase image-bank object", () => {
    expect(
      deriveSupabaseImageBankThumbnailUrl(
        "https://demo.supabase.co/storage/v1/object/public/image-bank/system/milk.png"
      )
    ).toBe(
      "https://demo.supabase.co/storage/v1/render/image/public/image-bank/system/milk.png?width=320&height=320&resize=contain&quality=70&format=webp"
    )
  })

  it("keeps an explicit thumbnail URL when one is already stored", () => {
    expect(
      resolveImageBankThumbnailUrl(
        "https://cdn.example.com/thumb.webp",
        "https://demo.supabase.co/storage/v1/object/public/image-bank/system/milk.png"
      )
    ).toBe("https://cdn.example.com/thumb.webp")
  })

  it("does not derive thumbnails for non-image-bank or inline data URLs", () => {
    expect(deriveSupabaseImageBankThumbnailUrl("data:image/png;base64,abc")).toBeNull()
    expect(deriveSupabaseImageBankThumbnailUrl("https://demo.supabase.co/storage/v1/object/public/store-uploads/a.png")).toBeNull()
    expect(deriveSupabaseImageBankThumbnailUrl("/local.png")).toBeNull()
  })
})
