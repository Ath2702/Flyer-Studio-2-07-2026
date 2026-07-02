"use client"

import type { MouseEvent } from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Flame, Sparkles, Store, TrendingUp } from "lucide-react"
import { StudioLoadingVisual } from "@/components/editor/StudioLoadingVisual"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { resolveHeroFallbackUrl, supabaseSlugHeroUrl } from "@/lib/template-assets"
import { BROKEN_TEMPLATE_IMAGE_URLS_KEY, getCustomerCardImageCandidates } from "@/lib/sample-templates"
import { localThumbnailPath, templateBlurDataUrl } from "@/lib/template-thumbs"
import type { TemplateDefinition } from "@/lib/types"
import { fetchAccountAccess } from "@/lib/billing/account-access"
import { useLocalEntitlements } from "@/lib/billing/entitlements"
import { toast } from "sonner"

function recordBrokenTemplateImage(slug: string, url: string | undefined, reason: string) {
  if (typeof window === "undefined" || !url) return
  try {
    const parsed = JSON.parse(localStorage.getItem(BROKEN_TEMPLATE_IMAGE_URLS_KEY) ?? "[]")
    const current = Array.isArray(parsed) ? parsed : []
    const next = [
      ...current.filter((row) => !(row && row.slug === slug && row.url === url && row.reason === reason)),
      { slug, url, reason, recorded_at: new Date().toISOString() },
    ].slice(-100)
    localStorage.setItem(BROKEN_TEMPLATE_IMAGE_URLS_KEY, JSON.stringify(next))
  } catch {
    // Diagnostics only; browsing should continue even in private/quota-limited storage.
  }
}

export function TemplateCard({
  template,
  priority = false,
  onBeforeNavigate,
}: {
  template: TemplateDefinition
  priority?: boolean
  onBeforeNavigate?: () => void
}) {
  const router = useRouter()
  const cardRef = useRef<HTMLAnchorElement>(null)
  const [pending, setPending] = useState(false)
  const [shouldLoadImage, setShouldLoadImage] = useState(priority)
  const { entitlements } = useLocalEntitlements()
  // Index into the ordered image-candidate chain; `failed` once every source fails.
  const [srcIndex, setSrcIndex] = useState(0)
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const languageLabel = template.language_label ?? (template.language === "mr" ? "Marathi" : "English")

  const heroFallbackUrl = resolveHeroFallbackUrl(template.hero_source)
  // Convention URL: header-images/<slug>.png lets a hero be swapped by upload only.
  const slugHeroUrl = template.is_supabase ? supabaseSlugHeroUrl(template.slug) : null
  // Pre-baked 400×225 WebP thumbnail (~20 KB) from scripts/build-template-thumbnails.mjs.
  // This is the fast path: 1 MB of thumbnails covers all templates instead of 100 MB
  // of full-size PNGs. The full hero stays as a fallback in the candidate chain.
  const thumbnailUrl = useMemo(() => localThumbnailPath(template.slug, template.language), [template.slug, template.language])
  const blurDataURL = useMemo(() => templateBlurDataUrl(template.slug, template.language), [template.slug, template.language])
  // Marathi cards fall back to the English hero so a missing Marathi image isn't blank.
  // Local PNG fallback only when this template actually has a local hero asset.

  // Ordered, de-duplicated image sources. If all fail the card hides itself, so the
  // customer never sees a blank/broken card. Supabase rows must prefer the live
  // row image; otherwise an older prebuilt thumbnail can mask a freshly uploaded hero.
  const candidates = useMemo(
    () => {
      const cardImages = getCustomerCardImageCandidates(template)
      const ordered = template.is_supabase
        ? [...cardImages, thumbnailUrl, slugHeroUrl, heroFallbackUrl]
        : [thumbnailUrl, ...cardImages, slugHeroUrl, heroFallbackUrl]
      return ordered.filter((url, index, all): url is string => Boolean(url) && all.indexOf(url) === index)
    },
    [heroFallbackUrl, slugHeroUrl, template, thumbnailUrl]
  )

  const currentSrc = candidates[srcIndex] ?? candidates[0]
  const thumbnailSrc = currentSrc

  useEffect(() => {
    setSrcIndex(0)
    setFailed(false)
    setLoaded(false)
    setShouldLoadImage(priority)
  }, [priority, template.slug])

  useEffect(() => {
    if (shouldLoadImage) return
    const node = cardRef.current
    if (!node) return
    if (typeof IntersectionObserver === "undefined") {
      setShouldLoadImage(true)
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setShouldLoadImage(true)
        observer.disconnect()
      },
      { rootMargin: "400px 0px" }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [shouldLoadImage])

  function handleHeroError() {
    recordBrokenTemplateImage(template.slug, currentSrc, "template-card-image-error")
    const next = srcIndex + 1
    if (next >= candidates.length) {
      if (process.env.NODE_ENV !== "production") {
        console.warn(`No working hero image for ${template.slug} (tried DB url + header-images/${template.slug}.png); showing branded fallback.`)
      }
      setFailed(true)
      return
    }
    if (candidates[next] === heroFallbackUrl) {
      console.info(`Missing local hero image for ${template.slug}; falling back to Pollinations.`)
    } else {
      console.info(`Hero image failed for ${template.slug}; trying fallback image.`)
    }
    setSrcIndex(next)
  }

  async function handleOpen(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    setPending(true)

    if (!entitlements.can_create_draft) {
      toast.error(entitlements.draft_limit_message || "You have used your 1 flyer template credit for this month. Please upgrade to customize more.")
      setPending(false)
      return
    }

    // Snapshot the templates browse view (scroll + filters) so returning restores it.
    onBeforeNavigate?.()
    router.push(`/studio/${template.slug}`)

    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), 5000)
    void (async () => {
      try {
        const accountAccess = await fetchAccountAccess(controller.signal).catch(() => null)
        if (accountAccess && !accountAccess.canUseEditor) {
          toast.error(accountAccess.message || "Please upgrade your plan to edit flyers.")
          router.replace("/billing")
          return
        }

        if (accountAccess?.status === "trial") {
          const trialResponse = await fetch("/api/trial/use-credit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({ templateSlug: template.slug }),
          })
          if (!trialResponse.ok) {
            const payload = await trialResponse.json().catch(() => null) as { error?: string } | null
            toast.error(payload?.error ?? "Trial credits used up. Upgrade to continue.")
            router.replace("/billing")
            return
          }
        }

        const response = await fetch("/api/flyers/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ templateSlug: template.slug, title: template.name }),
        })
        if (response.ok) {
          const data = (await response.json()) as { flyerId?: string }
          if (data.flyerId) {
            router.replace(`/studio/${data.flyerId}`)
          }
        }
      } catch {
        // Offline fallback keeps the already-open slug-based template flow.
      } finally {
        window.clearTimeout(timeoutId)
        setPending(false)
      }
    })()
  }

  return (
    <Link ref={cardRef} href={`/studio/${template.slug}`} data-testid="template-card" data-template-slug={template.slug} onClick={handleOpen} aria-busy={pending}>
      <Card className="relative group overflow-hidden border-border bg-card transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-primary/10">
        <div className="relative aspect-video overflow-hidden bg-muted">
          {failed || candidates.length === 0 ? (
            // Branded fallback keeps the card visible + selectable when every image
            // source fails, instead of a blank grey box or a removed card.
            <div
              data-testid="template-image-fallback"
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-primary/15 via-muted to-muted"
            >
              <Store className="size-8 text-muted-foreground/70" aria-hidden />
              <span className="line-clamp-2 px-4 text-center text-xs font-semibold text-foreground/70">{template.name}</span>
            </div>
          ) : (
            <>
              {/* Shimmer skeleton until the optimized thumbnail decodes. */}
              {!loaded ? (
                <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-muted to-muted-foreground/10" aria-hidden />
              ) : null}
              {shouldLoadImage && thumbnailSrc ? (
                <Image
                  src={thumbnailSrc}
                  alt={template.name}
                  fill
                  // Card render width is ~280-320px. Telling Next/Image the truth
                  // means it picks a 320w variant instead of 640w/1080w — the
                  // single biggest win on a 100 MB hero folder.
                  sizes="(min-width: 1536px) 280px, (min-width: 1280px) 320px, (min-width: 640px) 50vw, 100vw"
                  quality={68}
                  priority={priority}
                  loading={priority ? "eager" : "lazy"}
                  fetchPriority={priority ? "high" : "low"}
                  decoding="async"
                  {...(blurDataURL && thumbnailSrc === thumbnailUrl
                    ? ({ placeholder: "blur", blurDataURL } as const)
                    : {})}
                  className={cn(
                    "object-cover transition-all duration-500 group-hover:scale-[1.03]",
                    loaded ? "opacity-100" : "opacity-0"
                  )}
                  onLoad={() => setLoaded(true)}
                  onError={handleHeroError}
                />
              ) : null}
            </>
          )}
          <div className="absolute left-3 top-3 flex gap-2">
            {template.badges.includes("trending") ? (
              <Badge className="border-0 bg-purple-600 text-white">
                <TrendingUp className="mr-1 size-3" /> Trending
              </Badge>
            ) : null}
          </div>
          <div className="absolute right-3 top-3 flex gap-2">
            {template.badges.includes("hot") ? (
              <Badge className="border-0 bg-purple-600 text-white">
                <Flame className="mr-1 size-3" /> Hot
              </Badge>
            ) : null}
            {template.badges.includes("new") ? (
              <Badge className="border-0 bg-emerald-500 text-white">
                <Sparkles className="mr-1 size-3" /> New
              </Badge>
            ) : null}
            {template.is_ai ? <Badge className="border-0 bg-black text-white">AI</Badge> : null}
          </div>
        </div>
        <div className={cn("p-2.5", pending && "invisible")}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="min-w-0 truncate text-sm font-semibold">{template.name}</h3>
            <Badge variant="outline" className="shrink-0 text-[10px]">
              {languageLabel}
            </Badge>
          </div>
        </div>
        {pending ? (
          <div className="absolute inset-0 z-10 bg-card flex items-center justify-center" data-testid="template-opening-loader">
            <StudioLoadingVisual compact message="Opening template..." className="min-h-0 h-full w-full rounded-none bg-transparent" />
          </div>
        ) : null}
      </Card>
    </Link>
  )
}
