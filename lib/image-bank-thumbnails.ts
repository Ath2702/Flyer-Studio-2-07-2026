const IMAGE_BANK_BUCKET = "image-bank"
const THUMBNAIL_QUERY = "width=320&height=320&resize=contain&quality=70&format=webp"

export function deriveSupabaseImageBankThumbnailUrl(imageUrl: string | null | undefined): string | null {
  const rawUrl = imageUrl?.trim()
  if (!rawUrl || rawUrl.startsWith("data:")) return null

  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    return null
  }

  const marker = `/storage/v1/object/public/${IMAGE_BANK_BUCKET}/`
  const markerIndex = url.pathname.indexOf(marker)
  if (markerIndex < 0) return null

  const objectPath = url.pathname.slice(markerIndex + marker.length)
  if (!objectPath) return null

  url.pathname = `/storage/v1/render/image/public/${IMAGE_BANK_BUCKET}/${objectPath}`
  url.search = THUMBNAIL_QUERY
  return url.toString()
}

export function resolveImageBankThumbnailUrl(
  thumbUrl: string | null | undefined,
  imageUrl: string | null | undefined
): string | null {
  const explicitThumb = thumbUrl?.trim()
  if (explicitThumb) return explicitThumb
  return deriveSupabaseImageBankThumbnailUrl(imageUrl)
}
