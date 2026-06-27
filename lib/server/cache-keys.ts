export const PUBLIC_TEMPLATES_CACHE_KEY = "templates:public:v1"
export const PUBLIC_TEMPLATES_CACHE_TTL_SECONDS = 3600
export const IMAGE_LIBRARY_CACHE_TTL_SECONDS = 3600
export const IMAGE_LIBRARY_CACHE_PATTERN = "image-library:user:*:v1"

export function imageLibraryCacheKey(userId: string) {
  return `image-library:user:${userId}:v1`
}
