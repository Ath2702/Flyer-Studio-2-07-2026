import Link from "next/link"
import { Button } from "@/components/ui/button"
import { getTemplateDefinition } from "@/components/flyer-templates"

export default function TemplateDetailPage({ params }: { params: { slug: string } }) {
  const template = getTemplateDefinition(params.slug)
  return (
      <div className="mx-auto max-w-4xl">
      <div className="relative aspect-video overflow-hidden rounded-[8px] bg-muted p-8 text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={template.hero_image_url} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-black/20" />
        <div className="relative">
          <div className="text-5xl font-black uppercase">{template.name}</div>
          <p className="mt-3 max-w-lg text-white/80">{template.description}</p>
        </div>
      </div>
      <div className="mt-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black">{template.name}</h1>
          <p className="text-muted-foreground">{template.product_slots} product slots</p>
        </div>
        <Button>
          <Link href={`/studio/${template.slug}`}>Use this template</Link>
        </Button>
      </div>
    </div>
  )
}
