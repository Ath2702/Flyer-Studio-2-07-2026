"use client"

import type { MouseEvent, SyntheticEvent } from "react"
import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Flame, Sparkles, TrendingUp } from "lucide-react"
import { StudioLoadingVisual } from "@/components/editor/StudioLoadingVisual"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { resolveHeroFallbackUrl } from "@/lib/template-assets"
import type { TemplateDefinition } from "@/lib/types"

export function TemplateCard({ template }: { template: TemplateDefinition }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const supportedLanguages = template.supportedLanguages ?? ["en"]
  const languageLabel = supportedLanguages.map((language) => language.toUpperCase()).join(" · ")

  const heroFallbackUrl = resolveHeroFallbackUrl(template.hero_source)

  function handleHeroError(event: SyntheticEvent<HTMLImageElement>) {
    if (!heroFallbackUrl || event.currentTarget.getAttribute("src") === heroFallbackUrl) return

    console.error(`Missing local hero image for ${template.slug}; falling back to Pollinations.`)
    event.currentTarget.src = heroFallbackUrl
  }

  function handleOpen(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    setPending(true)
    window.setTimeout(() => router.push(`/studio/${template.slug}`), 120)
  }

  return (
    <Link href={`/studio/${template.slug}`} data-testid="template-card" data-template-slug={template.slug} onClick={handleOpen} aria-busy={pending}>
      <Card className="overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
        <div className="relative aspect-[16/10] overflow-hidden bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={template.hero_image_url} alt={template.name} loading="lazy" className="h-full w-full object-cover" onError={handleHeroError} />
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
        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="min-w-0 text-base font-semibold">{template.name}</h3>
            <Badge variant="outline" className="shrink-0">
              {languageLabel}
            </Badge>
          </div>
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{template.description}</p>
        </div>
      </Card>
      {pending ? (
        <div className="fixed inset-0 z-50 bg-white" data-testid="template-opening-loader">
          <StudioLoadingVisual message="Opening your flyer template..." />
        </div>
      ) : null}
    </Link>
  )
}
