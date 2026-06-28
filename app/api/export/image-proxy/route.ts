import { classifyExportImageUrl, redactExportImageUrl } from "@/lib/export/export-image-preflight"
import { withLogging } from "@/lib/server/logger"
import { requireAccountCapability, requireAuth } from "@/lib/server/request-guards"

const ALLOWED_EXPORT_IMAGE_HOSTS = new Set([
  "images.unsplash.com",
  "image.pollinations.ai",
])

const EXPORT_IMAGE_PROXY_CACHE_CONTROL = "public, max-age=31536000, immutable"

function isAllowedExportImageUrl(url: string) {
  const classification = classifyExportImageUrl(url)
  if (classification.risk === "public_safe") return true

  try {
    const parsed = new URL(classification.normalizedUrl)
    return parsed.protocol === "https:" && ALLOWED_EXPORT_IMAGE_HOSTS.has(parsed.hostname.toLowerCase())
  } catch {
    return false
  }
}

async function proxyExportImage(request: Request) {
  const auth = await requireAuth()
  if (!auth.ok) return auth.response

  const account = await requireAccountCapability(auth.supabase, auth.user.id, "canExport", auth.user.email)
  if (!account.ok) return account.response

  const requestUrl = new URL(request.url)
  const rawUrl = requestUrl.searchParams.get("url")

  if (!rawUrl) {
    return Response.json({ error: "Missing image URL." }, { status: 400 })
  }

  let targetUrl: URL
  try {
    targetUrl = new URL(rawUrl)
  } catch {
    return Response.json({ error: "Invalid image URL." }, { status: 400 })
  }

  if (!["http:", "https:"].includes(targetUrl.protocol) || !isAllowedExportImageUrl(targetUrl.toString())) {
    return Response.json({ error: "Image URL is not allowed for export proxying." }, { status: 403 })
  }

  try {
    const response = await fetch(targetUrl, {
      headers: {
        Accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8",
      },
      signal: AbortSignal.timeout(8000),
    })

    if (!response.ok) {
      return Response.json({ error: "Image could not be loaded." }, { status: 502 })
    }

    const contentType = response.headers.get("Content-Type")?.split(";")[0]?.toLowerCase() || "application/octet-stream"
    if (!contentType.startsWith("image/")) {
      return Response.json({ error: "URL did not return an image." }, { status: 415 })
    }

    const bytes = await response.arrayBuffer()
    return new Response(bytes, {
      headers: {
        "Cache-Control": EXPORT_IMAGE_PROXY_CACHE_CONTROL,
        "Content-Type": contentType,
      },
    })
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[export/image-proxy] load failed", {
        url: redactExportImageUrl(targetUrl.toString()),
        error,
      })
    }
    return Response.json({ error: "Image proxy failed." }, { status: 502 })
  }
}

export const GET = withLogging(proxyExportImage)
