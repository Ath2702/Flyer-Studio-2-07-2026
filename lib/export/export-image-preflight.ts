import type { FlyerZones, Product, ProductState } from "@/lib/types"

export type ExportImageRisk =
  | "public_safe"
  | "private_or_unknown"
  | "data_url"
  | "same_origin"
  | "external"
  | "missing"
  | "cors_risk"

export type ExportImageRiskFlag = ExportImageRisk

export type ExportImageClassification = {
  originalUrl: string
  normalizedUrl: string
  risk: ExportImageRisk
  flags: ExportImageRiskFlag[]
  reason: string
}

export type ExportImagePreflightReport = {
  total: number
  images: ExportImageClassification[]
  counts: Record<ExportImageRisk, number>
  risky: ExportImageClassification[]
  hasRisk: boolean
}

type ExportImageSource = {
  zones?: Partial<FlyerZones> | null
  products?: Array<Partial<Product>> | null
  productStates?: Array<Partial<ProductState>> | null
}

const PUBLIC_LOCAL_ASSET_PREFIXES = [
  "/templates/hero/",
  "/templates/previews/",
  "/image-bank/system/",
  "/image-bank/thumbnails/",
]

const PUBLIC_SUPABASE_BUCKETS = new Set([
  "header-images",
  "header-images-en",
  "header-images-hi",
  "header-images-mr",
  "image-bank",
  "image-bank-thumbnails",
  "public-image-bank",
  "system-image-bank",
  "template-previews",
])

const PRIVATE_SUPABASE_BUCKET_HINTS = [
  "owner",
  "owners",
  "private",
  "store",
  "stores",
  "upload",
  "uploads",
  "user",
  "users",
]

const SIGNED_STORAGE_MARKERS = [
  "/storage/v1/object/sign/",
  "/storage/v1/object/authenticated/",
]

function normalizeImageUrl(url: string | null | undefined) {
  return (url ?? "").trim()
}

function addUniqueImageUrl(urls: string[], seen: Set<string>, value: string | null | undefined) {
  const normalized = normalizeImageUrl(value)
  if (!normalized || seen.has(normalized)) return
  seen.add(normalized)
  urls.push(normalized)
}

function parseUrl(url: string): URL | null {
  try {
    if (url.startsWith("/")) {
      return new URL(url, "http://localhost")
    }
    return new URL(url)
  } catch {
    return null
  }
}

function isSupabaseStorageUrl(url: string) {
  return /\/storage\/v1\/object\//.test(url)
}

function includesSignedStorageMarker(url: string) {
  const lowerUrl = url.toLowerCase()
  if (SIGNED_STORAGE_MARKERS.some((marker) => lowerUrl.includes(marker))) return true

  const parsed = parseUrl(url)
  if (!parsed) return false

  return ["token", "signature", "expires"].some((param) => parsed.searchParams.has(param))
}

function readSupabasePublicBucket(url: string): string | null {
  const parsed = parseUrl(url)
  if (!parsed) return null

  const marker = "/storage/v1/object/public/"
  const markerIndex = parsed.pathname.indexOf(marker)
  if (markerIndex === -1) return null

  const afterMarker = parsed.pathname.slice(markerIndex + marker.length)
  const [bucket] = afterMarker.split("/")
  return bucket ? decodeURIComponent(bucket).toLowerCase() : null
}

function hasPrivateBucketHint(bucket: string) {
  return PRIVATE_SUPABASE_BUCKET_HINTS.some((hint) => bucket.includes(hint))
}

function hasPrivateStoragePathHint(path: string) {
  const lowerPath = path.toLowerCase()
  return PRIVATE_SUPABASE_BUCKET_HINTS.some((hint) => lowerPath.split(/[/?#._-]+/).includes(hint) || lowerPath.includes(`/${hint}/`))
}

function readSupabasePublicBucketAndPath(url: string): { bucket: string; path: string } | null {
  const parsed = parseUrl(url)
  if (!parsed) return null

  const marker = "/storage/v1/object/public/"
  const markerIndex = parsed.pathname.indexOf(marker)
  if (markerIndex === -1) return null

  const afterMarker = parsed.pathname.slice(markerIndex + marker.length)
  const [bucket, ...pathParts] = afterMarker.split("/")
  if (!bucket) return null

  return {
    bucket: decodeURIComponent(bucket).toLowerCase(),
    path: decodeURIComponent(pathParts.join("/")),
  }
}

function isSafePublicImageBankStoragePath(path: string) {
  const normalized = path.replace(/^\/+/, "").toLowerCase()
  return normalized.startsWith("system/") || normalized.startsWith("thumbnails/system/")
}

export function isDataUrl(url: string | null | undefined) {
  return /^data:image\//i.test(normalizeImageUrl(url))
}

export function isSameOriginUrl(url: string | null | undefined, origin?: string) {
  const normalizedUrl = normalizeImageUrl(url)
  if (!normalizedUrl) return false
  if (normalizedUrl.startsWith("/") && !normalizedUrl.startsWith("//")) return true

  const parsed = parseUrl(normalizedUrl)
  if (!parsed) return false

  const runtimeOrigin =
    origin ??
    (typeof window !== "undefined" && window.location?.origin ? window.location.origin : undefined)
  return runtimeOrigin ? parsed.origin === runtimeOrigin : false
}

export function isLikelyPublicAssetUrl(url: string | null | undefined) {
  const normalizedUrl = normalizeImageUrl(url)
  if (!normalizedUrl || isDataUrl(normalizedUrl) || includesSignedStorageMarker(normalizedUrl)) return false

  if (normalizedUrl.startsWith("/") && !normalizedUrl.startsWith("//")) {
    return PUBLIC_LOCAL_ASSET_PREFIXES.some((prefix) => normalizedUrl.startsWith(prefix))
  }

  if (!isSupabaseStorageUrl(normalizedUrl)) return false

  const storage = readSupabasePublicBucketAndPath(normalizedUrl)
  const bucket = storage?.bucket ?? readSupabasePublicBucket(normalizedUrl)
  if (!bucket || hasPrivateBucketHint(bucket)) return false
  if (storage?.path && hasPrivateStoragePathHint(storage.path)) return false
  if (bucket === "image-bank") return Boolean(storage?.path && isSafePublicImageBankStoragePath(storage.path))

  return PUBLIC_SUPABASE_BUCKETS.has(bucket)
}

export function redactExportImageUrl(url: string | null | undefined) {
  const normalizedUrl = normalizeImageUrl(url)
  if (!normalizedUrl) return "[missing]"
  if (isDataUrl(normalizedUrl)) return "data:image/[redacted]"

  const parsed = parseUrl(normalizedUrl)
  if (!parsed) return "[invalid-url]"

  const storageMatch = parsed.pathname.match(/^(.*\/storage\/v1\/object\/(?:public|sign|authenticated)\/).*/)
  if (storageMatch) {
    return `${parsed.origin}${storageMatch[1]}[redacted]`
  }

  if (normalizedUrl.startsWith("/") && !normalizedUrl.startsWith("//")) {
    return parsed.pathname
  }

  return `${parsed.origin}/[redacted]`
}

export function classifyExportImageUrl(url: string | null | undefined): ExportImageClassification {
  const originalUrl = url ?? ""
  const normalizedUrl = normalizeImageUrl(url)

  if (!normalizedUrl) {
    return {
      originalUrl,
      normalizedUrl,
      risk: "missing",
      flags: ["missing"],
      reason: "Image URL is empty or missing.",
    }
  }

  if (isDataUrl(normalizedUrl)) {
    return {
      originalUrl,
      normalizedUrl,
      risk: "data_url",
      flags: ["data_url"],
      reason: "Data URLs are already embedded in the flyer document.",
    }
  }

  const sameOrigin = isSameOriginUrl(normalizedUrl)
  const publicSafe = isLikelyPublicAssetUrl(normalizedUrl)
  const external = !sameOrigin

  if (publicSafe) {
    return {
      originalUrl,
      normalizedUrl,
      risk: "public_safe",
      flags: ["public_safe", sameOrigin ? "same_origin" : "external"],
      reason: "URL matches a known public asset convention.",
    }
  }

  if (isSupabaseStorageUrl(normalizedUrl) || includesSignedStorageMarker(normalizedUrl)) {
    return {
      originalUrl,
      normalizedUrl,
      risk: "private_or_unknown",
      flags: external ? ["private_or_unknown", "external", "cors_risk"] : ["private_or_unknown", "same_origin"],
      reason: "Supabase storage URL is not a known public asset bucket/path, or appears signed/private.",
    }
  }

  if (sameOrigin) {
    return {
      originalUrl,
      normalizedUrl,
      risk: "same_origin",
      flags: ["same_origin"],
      reason: "Same-origin image; export can attempt it, but it is not marked public-cacheable.",
    }
  }

  return {
    originalUrl,
    normalizedUrl,
    risk: "external",
    flags: ["external", "cors_risk"],
    reason: "External image may fail canvas export if CORS headers are missing.",
  }
}

export function collectExportImageUrls(source: ExportImageSource) {
  const urls: string[] = []
  const seen = new Set<string>()

  addUniqueImageUrl(urls, seen, source.zones?.hero?.backgroundImage)
  addUniqueImageUrl(urls, seen, source.zones?.store_overrides?.logo_url)

  for (const product of source.products ?? []) {
    addUniqueImageUrl(urls, seen, product.image_url)
  }

  for (const productState of source.productStates ?? []) {
    addUniqueImageUrl(urls, seen, productState.image_url)
  }

  for (const productState of source.productStates ?? []) {
    addUniqueImageUrl(urls, seen, productState.custom_image_url)
    addUniqueImageUrl(urls, seen, productState.override?.image_url)
    addUniqueImageUrl(urls, seen, productState.override?.custom_image_url)
  }

  return urls
}

export function collectExportImageUrlsFromElement(node: HTMLElement) {
  const urls: string[] = []
  const seen = new Set<string>()

  for (const image of Array.from(node.querySelectorAll("img"))) {
    addUniqueImageUrl(urls, seen, image.currentSrc || image.src || image.getAttribute("src"))
  }

  return urls
}

function createEmptyCounts(): Record<ExportImageRisk, number> {
  return {
    public_safe: 0,
    private_or_unknown: 0,
    data_url: 0,
    same_origin: 0,
    external: 0,
    missing: 0,
    cors_risk: 0,
  }
}

function isRiskyClassification(classification: ExportImageClassification) {
  return (
    classification.risk === "private_or_unknown" ||
    classification.risk === "external" ||
    classification.risk === "missing" ||
    classification.risk === "cors_risk" ||
    classification.flags.includes("cors_risk")
  )
}

export function buildExportImagePreflightReport(urls: Array<string | null | undefined>): ExportImagePreflightReport {
  const images: ExportImageClassification[] = []
  const seen = new Set<string>()

  for (const url of urls) {
    const classification = classifyExportImageUrl(url)
    const key = classification.normalizedUrl || "__missing__"
    if (seen.has(key)) continue
    seen.add(key)
    images.push(classification)
  }

  const counts = createEmptyCounts()
  for (const image of images) {
    counts[image.risk] += 1
  }

  const risky = images.filter(isRiskyClassification)

  return {
    total: images.length,
    images,
    counts,
    risky,
    hasRisk: risky.length > 0,
  }
}
