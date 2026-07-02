"use client"

import { useEffect, useMemo, useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useEditorStore } from "@/lib/editor-store"
import { getCustomerCardImageCandidates, getTemplates, readCachedSupabaseTemplateHeroUrl } from "@/lib/sample-templates"
import { fetchSupabaseTemplates } from "@/lib/supabase-templates"
import { localThumbnailPath, templateBlurDataUrl } from "@/lib/template-thumbs"
import type { Lang, TemplateDefinition } from "@/lib/types"
import { cn } from "@/lib/utils"

const categories = ["all", "festival", "weekend", "combo", "match", "monsoon", "school"] as const
const TEMPLATE_BATCH_SIZE = 8
const TEMPLATE_HERO_PRELOAD_TIMEOUT_MS = 1800
const previewLanguages: ReadonlyArray<{ value: Lang; label: string }> = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी" },
  { value: "mr", label: "मराठी" },
]

const heroPreloadCache = new Map<string, Promise<void>>()

function uniqueStrings(values: Array<string | null | undefined>) {
  return values.filter((value, index, all): value is string => Boolean(value) && all.indexOf(value) === index)
}

function preloadImage(src: string, timeoutMs = TEMPLATE_HERO_PRELOAD_TIMEOUT_MS) {
  if (typeof window === "undefined" || !src) return Promise.resolve()
  if (process.env.NODE_ENV === "test") return Promise.resolve()
  const cached = heroPreloadCache.get(src)
  if (cached) return cached

  const promise = new Promise<void>((resolve) => {
    const image = new window.Image()
    let settled = false
    const done = () => {
      if (settled) return
      settled = true
      window.clearTimeout(timeout)
      resolve()
    }
    const timeout = window.setTimeout(done, timeoutMs)
    image.decoding = "async"
    image.onload = done
    image.onerror = done
    image.src = src
    if (image.complete) done()
  })

  heroPreloadCache.set(src, promise)
  return promise
}

function templateHeroPreloadSrc(template: TemplateDefinition) {
  return (
    readCachedSupabaseTemplateHeroUrl(template.slug) ??
    template.defaultZones.hero.backgroundImage ??
    template.hero_image_url ??
    template.preview_image_url ??
    null
  )
}

function preloadTemplateHero(template: TemplateDefinition) {
  const src = templateHeroPreloadSrc(template)
  return src ? preloadImage(src) : Promise.resolve()
}

function TemplatePanelPreview({ template }: { template: TemplateDefinition }) {
  const thumbnailUrl = useMemo(() => localThumbnailPath(template.slug, template.language), [template.slug, template.language])
  const blurDataURL = useMemo(() => templateBlurDataUrl(template.slug, template.language), [template.slug, template.language])
  const candidates = useMemo(
    () => {
      const cardImages = getCustomerCardImageCandidates(template)
      return template.is_supabase
        ? uniqueStrings([...cardImages, thumbnailUrl])
        : uniqueStrings([thumbnailUrl, ...cardImages])
    },
    [template, thumbnailUrl]
  )
  const [srcIndex, setSrcIndex] = useState(0)
  const [failed, setFailed] = useState(false)
  const currentSrc = candidates[srcIndex]

  useEffect(() => {
    setSrcIndex(0)
    setFailed(false)
  }, [template.slug])

  function handleError() {
    const nextIndex = srcIndex + 1
    if (nextIndex >= candidates.length) {
      setFailed(true)
      return
    }
    setSrcIndex(nextIndex)
  }

  return (
    <div data-testid="editor-template-preview" className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
      {!failed && currentSrc ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={currentSrc}
          alt={`${template.name} preview`}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          style={blurDataURL && currentSrc === thumbnailUrl ? { backgroundImage: `url(${blurDataURL})`, backgroundSize: "cover" } : undefined}
          onError={handleError}
        />
      ) : (
        <div data-testid="editor-template-preview-fallback" className="flex h-full w-full items-center justify-center bg-muted px-2 text-center text-[10px] font-semibold leading-tight text-muted-foreground">
          {template.name}
        </div>
      )}
    </div>
  )
}

export function TemplatePicker() {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState<(typeof categories)[number]>("all")
  const [templatesVersion, setTemplatesVersion] = useState(0)
  const zones = useEditorStore((state) => state.zones)
  const updateZones = useEditorStore((state) => state.updateZones)
  const [previewLanguage, setPreviewLanguage] = useState<Lang>(zones?.language ?? "en")
  const [visibleCount, setVisibleCount] = useState(TEMPLATE_BATCH_SIZE)
  const [applyingSlug, setApplyingSlug] = useState<string | null>(null)
  // Re-read localStorage-backed Supabase rows whenever the live fetch/version event lands.
  void templatesVersion
  const templates = getTemplates({
    language: previewLanguage,
    dynamic: true,
  })

  useEffect(() => {
    let cancelled = false

    fetchSupabaseTemplates()
      .catch(() => [])
      .finally(() => {
        if (!cancelled) setTemplatesVersion((value) => value + 1)
      })

    const handleTemplatesChanged = () => setTemplatesVersion((value) => value + 1)
    window.addEventListener("templates-changed", handleTemplatesChanged)
    window.addEventListener("storage", handleTemplatesChanged)

    return () => {
      cancelled = true
      window.removeEventListener("templates-changed", handleTemplatesChanged)
      window.removeEventListener("storage", handleTemplatesChanged)
    }
  }, [])

  const orderedTemplates = useMemo(() => {
    const timestamp = (template: TemplateDefinition) => Date.parse(template.updated_at ?? template.created_at ?? "") || 0

    return [...templates].sort((a, b) => {
      const recentDelta = timestamp(b) - timestamp(a)
      if (recentDelta !== 0) return recentDelta
      if (a.is_supabase !== b.is_supabase) return a.is_supabase ? -1 : 1
      return a.sort_order - b.sort_order
    })
  }, [templates])

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return orderedTemplates.filter((template) => {
      const haystack = [template.name, template.description, template.category, ...template.tags].join(" ").toLowerCase()
      const categoryMatches = category === "all" || haystack.includes(category)
      const queryMatches = !normalizedQuery || haystack.includes(normalizedQuery)
      return categoryMatches && queryMatches
    })
  }, [category, query, orderedTemplates])

  useEffect(() => {
    setVisibleCount(TEMPLATE_BATCH_SIZE)
  }, [category, query, previewLanguage, orderedTemplates.length])

  const visibleTemplates = filtered.slice(0, visibleCount)
  const hasMoreTemplates = visibleTemplates.length < filtered.length
  const reachedEnd = filtered.length > 0 && !hasMoreTemplates

  async function applyTemplate(template: TemplateDefinition) {
    if (applyingSlug) return
    setApplyingSlug(template.slug)
    try {
      await preloadTemplateHero(template)
      updateZones((oldZones) => ({
        ...template.defaultZones,
        language: previewLanguage === "mr" ? "mr" : oldZones.language,
        copyOverrides: oldZones.copyOverrides,
        templateSlug: template.slug,
        productGrid: {
          ...template.defaultZones.productGrid,
          productIds: oldZones.productGrid.productIds,
          productCount: oldZones.productGrid.productIds.length || template.defaultZones.productGrid.productCount,
        },
      }))
    } finally {
      setApplyingSlug(null)
    }
  }

  return (
    <div data-editor-panel="templates" data-testid="panel-templates" className="grid gap-6 p-5">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Templates</div>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-zinc-900 dark:text-white">Choose a supermarket layout</h2>
      </header>
      <div className="grid gap-2">
        <Input placeholder="Search templates" value={query} onChange={(event) => setQuery(event.target.value)} />
        <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
          Template preview language
          <select
            className="h-8 rounded-lg border border-border bg-background px-2 text-sm font-semibold text-foreground outline-none transition hover:border-primary focus:border-primary"
            value={previewLanguage}
            onChange={(event) => setPreviewLanguage(event.target.value as Lang)}
          >
            {previewLanguages.map((language) => (
              <option key={language.value} value={language.value}>
                {language.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            className={cn("rounded-full border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-all", category === item ? "border-zinc-300 bg-zinc-200/70 text-zinc-900 shadow-inner dark:border-white/20 dark:bg-white/10 dark:text-white" : "border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-zinc-200")}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <div className="grid gap-3">
        {visibleTemplates.map((template) => {
          const current = zones?.templateSlug === template.slug
          const applying = applyingSlug === template.slug
          return (
            <div
              key={template.slug}
              data-testid="template-card"
              data-template-slug={template.slug}
              className={cn("grid gap-3 rounded-lg p-3", current && "ring-2 ring-primary")}
              onPointerEnter={() => void preloadTemplateHero(template)}
            >
              <div className="flex items-start gap-3">
                <TemplatePanelPreview template={template} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 font-semibold leading-tight">{template.name}</div>
                    {current ? <Badge className="shrink-0">Current</Badge> : null}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{template.description}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {template.tags.slice(0, 3).map((tag) => (
                  <Badge key={tag} variant="outline">
                    {tag}
                  </Badge>
                ))}
              </div>
              <Button
                type="button"
                variant={current ? "secondary" : "ghost"}
                className={cn("w-full rounded-lg font-bold transition-all", current ? "bg-emerald-500/20 text-emerald-700 shadow-[inset_0_1px_0_rgba(16,185,129,0.1)] hover:bg-emerald-500/30 dark:text-emerald-400" : "bg-zinc-100 text-zinc-600 hover:bg-red-100 hover:text-red-600 dark:bg-white/[0.02] dark:text-zinc-400 dark:hover:bg-red-500/10 dark:hover:text-red-400")}
                disabled={Boolean(applyingSlug) || current}
                onFocus={() => void preloadTemplateHero(template)}
                onClick={() => void applyTemplate(template)}
              >
                {applying ? "Applying..." : current ? "Applied" : "Apply"}
              </Button>
            </div>
          )
        })}
        {hasMoreTemplates ? (
          <Button type="button" variant="outline" onClick={() => setVisibleCount((count) => count + TEMPLATE_BATCH_SIZE)}>
            Load more templates
          </Button>
        ) : null}
        {reachedEnd ? (
          <div className="mt-2 flex flex-col items-center justify-center pb-4 pt-2 text-center">
            <div className="mb-3 h-1.5 w-14 rounded-full bg-primary/20 dark:bg-primary/10" />
            <div className="text-sm font-bold text-muted-foreground">End of Templates</div>
            <p className="mt-1 text-xs text-muted-foreground/70">You&apos;ve reached the bottom.</p>
          </div>
        ) : null}
      </div>
    </div>
  )
}
