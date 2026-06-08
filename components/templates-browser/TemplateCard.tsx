import Link from "next/link"
import { Flame, Sparkles, TrendingUp } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import type { TemplateDefinition } from "@/lib/types"

export function TemplateCard({ template }: { template: TemplateDefinition }) {
  const supportedLanguages = template.supportedLanguages ?? ["en"]
  const languageLabel = supportedLanguages.map((language) => language.toUpperCase()).join(" · ")

  return (
    <Link href={`/studio/${template.slug}`} data-testid="template-card" data-template-slug={template.slug}>
      <Card className="overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
        <div className="relative aspect-[16/10] overflow-hidden bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={template.hero_image_url} alt={template.name} loading="lazy" className="h-full w-full object-cover" />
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
    </Link>
  )
}
