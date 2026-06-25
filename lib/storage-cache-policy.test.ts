import { describe, expect, it } from "vitest"

import {
  classifyStorageCacheTarget,
  imageBankSystemThumbnailPath,
  IMAGE_BANK_IMMUTABLE_THUMBNAIL_CACHE_CONTROL,
  IMAGE_BANK_MUTABLE_PUBLIC_CACHE_CONTROL,
} from "@/lib/storage-cache-policy"

describe("storage cache policy helpers", () => {
  it("builds versioned public system thumbnail paths", () => {
    expect(imageBankSystemThumbnailPath("Amul Milk 500ml", "a1b2c3d4e5f6")).toBe("system/thumbs/amul-milk-500ml-a1b2c3d4.webp")
  })

  it("allows long cache only for versioned system/public image-bank thumbnails", () => {
    expect(classifyStorageCacheTarget({ bucket: "image-bank", path: "system/thumbs/amul-milk-a1b2c3d4.webp", source: "system" })).toMatchObject({
      publicCacheAllowed: true,
      cacheControl: IMAGE_BANK_IMMUTABLE_THUMBNAIL_CACHE_CONTROL,
    })

    expect(classifyStorageCacheTarget({ bucket: "image-bank", path: "system/amul-milk.png", source: "system" })).toMatchObject({
      publicCacheAllowed: true,
      cacheControl: IMAGE_BANK_MUTABLE_PUBLIC_CACHE_CONTROL,
    })
  })

  it("does not recommend public cache for owner/private/upload storage targets", () => {
    expect(classifyStorageCacheTarget({ bucket: "store-uploads", path: "rmbg/user-1/item.png", source: "upload" })).toMatchObject({
      publicCacheAllowed: false,
      cacheControl: null,
    })
    expect(classifyStorageCacheTarget({ bucket: "image-bank", path: "uploads/user-1/item.png", source: "upload" })).toMatchObject({
      publicCacheAllowed: false,
      cacheControl: null,
    })
    expect(classifyStorageCacheTarget({ bucket: "image-bank", path: "system/thumbs/amul-milk.webp", source: "system" })).toMatchObject({
      publicCacheAllowed: true,
      cacheControl: IMAGE_BANK_MUTABLE_PUBLIC_CACHE_CONTROL,
    })
  })
})
