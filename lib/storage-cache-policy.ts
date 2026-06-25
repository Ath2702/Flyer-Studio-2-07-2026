export const IMAGE_BANK_MUTABLE_PUBLIC_CACHE_CONTROL = "3600"
export const IMAGE_BANK_IMMUTABLE_THUMBNAIL_CACHE_CONTROL = "31536000"

type StorageCacheTarget = {
  bucket: string
  path: string
  source?: string | null
}

export type StorageCacheDecision = {
  publicCacheAllowed: boolean
  cacheControl: string | null
  reason: string
}

const PRIVATE_STORAGE_HINTS = ["owner", "owners", "private", "store", "stores", "upload", "uploads", "user", "users"]

function slugifyStoragePart(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function hasPrivateHint(value: string) {
  const lower = value.toLowerCase()
  return PRIVATE_STORAGE_HINTS.some((hint) => lower.split(/[/?#._-]+/).includes(hint) || lower.includes(`/${hint}/`))
}

function isVersionedImagePath(path: string) {
  return /-[a-f0-9]{8,}\.(?:avif|webp|png|jpe?g)$/i.test(path)
}

function isSystemImageBankPath(path: string) {
  const normalized = path.replace(/^\/+/, "").toLowerCase()
  return normalized.startsWith("system/") || normalized.startsWith("thumbnails/system/")
}

function isSystemImageBankThumbnailPath(path: string) {
  const normalized = path.replace(/^\/+/, "").toLowerCase()
  return normalized.startsWith("system/thumbs/") || normalized.startsWith("thumbnails/system/")
}

export function imageBankSystemThumbnailPath(canonicalName: string, versionHash: string) {
  const slug = slugifyStoragePart(canonicalName) || "image"
  const hash = slugifyStoragePart(versionHash).replace(/-/g, "").slice(0, 8) || "00000000"
  return `system/thumbs/${slug}-${hash}.webp`
}

export function classifyStorageCacheTarget(target: StorageCacheTarget): StorageCacheDecision {
  const bucket = target.bucket.trim().toLowerCase()
  const path = target.path.trim()
  const source = target.source?.trim().toLowerCase() ?? null

  if (!bucket || !path) {
    return { publicCacheAllowed: false, cacheControl: null, reason: "Missing bucket or path." }
  }

  if (source && source !== "system" && source !== "public") {
    return { publicCacheAllowed: false, cacheControl: null, reason: "Only system/public storage targets may receive shared cache metadata." }
  }

  if (hasPrivateHint(bucket) || hasPrivateHint(path)) {
    return { publicCacheAllowed: false, cacheControl: null, reason: "Bucket or path has owner/private/upload/store/user risk." }
  }

  if (bucket === "image-bank") {
    if (!isSystemImageBankPath(path)) {
      return { publicCacheAllowed: false, cacheControl: null, reason: "image-bank is mixed-risk unless the path uses the system convention." }
    }

    const cacheControl =
      isSystemImageBankThumbnailPath(path) && isVersionedImagePath(path)
        ? IMAGE_BANK_IMMUTABLE_THUMBNAIL_CACHE_CONTROL
        : IMAGE_BANK_MUTABLE_PUBLIC_CACHE_CONTROL

    return { publicCacheAllowed: true, cacheControl, reason: "System image-bank asset with explicit public path convention." }
  }

  if (bucket === "image-bank-thumbnails" || bucket === "public-image-bank" || bucket === "system-image-bank") {
    const cacheControl = isVersionedImagePath(path) ? IMAGE_BANK_IMMUTABLE_THUMBNAIL_CACHE_CONTROL : IMAGE_BANK_MUTABLE_PUBLIC_CACHE_CONTROL
    return { publicCacheAllowed: true, cacheControl, reason: "Dedicated public image-bank asset bucket." }
  }

  return { publicCacheAllowed: false, cacheControl: null, reason: "Bucket is not an approved public image-bank cache target." }
}
