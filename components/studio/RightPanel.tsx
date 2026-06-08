"use client"

import { Slider } from "@/components/ui/slider"
import { ColorCustomizer } from "@/components/studio/ColorCustomizer"
import { GridEditMode } from "@/components/studio/GridEditMode"
import { PaperSizeSelector } from "@/components/studio/PaperSizeSelector"
import type { Flyer } from "@/lib/types"
import { cn } from "@/lib/utils"

interface RightPanelProps {
  activeTool: string
  flyer: Flyer
  onChange: (flyer: Flyer) => void
  className?: string
}

function firstValue(value: number | readonly number[]) {
  return Array.isArray(value) ? value[0] ?? 0 : value
}

function PanelSection({
  title,
  defaultOpen = false,
  children,
}: {
  title: string
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  return (
    <details className="rounded-[8px] border bg-card p-3 text-card-foreground" open={defaultOpen}>
      <summary className="cursor-pointer select-none text-sm font-black">{title}</summary>
      <div className="mt-4">{children}</div>
    </details>
  )
}

export function RightPanel({ activeTool, flyer, onChange, className }: RightPanelProps) {
  return (
    <aside className={cn("overflow-y-auto border-l bg-background p-4", className)}>
      <div className="text-sm font-black uppercase tracking-wide">{activeTool} Settings</div>
      <div className="mt-4 grid gap-3">
        <PanelSection title="Paper Size" defaultOpen>
          <PaperSizeSelector value={flyer.paper_size} onChange={(paper_size) => onChange({ ...flyer, paper_size })} />
        </PanelSection>

        <PanelSection title="Grid Layout" defaultOpen={activeTool === "grid"}>
          <GridEditMode flyer={flyer} onChange={onChange} />
        </PanelSection>

        <PanelSection title="Image Settings" defaultOpen={activeTool === "images"}>
          <div className="grid gap-4">
            <label className="grid gap-2 text-sm font-semibold">
              Pricing Container Size: {flyer.pricing_container_size_pct}%
              <Slider
                min={-40}
                max={40}
                step={5}
                value={[flyer.pricing_container_size_pct]}
                onValueChange={(value) => onChange({ ...flyer, pricing_container_size_pct: firstValue(value) })}
              />
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              Offer Badge Size: {flyer.offer_badge_size_pct}%
              <Slider
                min={-40}
                max={40}
                step={5}
                value={[flyer.offer_badge_size_pct]}
                onValueChange={(value) => onChange({ ...flyer, offer_badge_size_pct: firstValue(value) })}
              />
            </label>
          </div>
        </PanelSection>

        <PanelSection title="Grid Settings">
          <label className="grid gap-2 text-sm font-semibold">
            Product Name Font Size: {flyer.product_name_font_size_pct}%
            <Slider
              min={-100}
              max={100}
              step={25}
              value={[flyer.product_name_font_size_pct]}
              onValueChange={(value) => onChange({ ...flyer, product_name_font_size_pct: firstValue(value) })}
            />
          </label>
        </PanelSection>

        <PanelSection title="Color Customization" defaultOpen={activeTool === "colors"}>
          <div className="grid gap-5">
            <ColorCustomizer flyer={flyer} onChange={onChange} />
            <label className="grid gap-2 text-sm font-semibold">
              Price Container Hue: {flyer.price_container_hue} deg
              <Slider
                min={0}
                max={360}
                step={5}
                value={[flyer.price_container_hue]}
                onValueChange={(value) => onChange({ ...flyer, price_container_hue: firstValue(value) })}
              />
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              MRP Container Hue: {flyer.mrp_container_hue} deg
              <Slider
                min={0}
                max={360}
                step={5}
                value={[flyer.mrp_container_hue]}
                onValueChange={(value) => onChange({ ...flyer, mrp_container_hue: firstValue(value) })}
              />
            </label>
          </div>
        </PanelSection>
      </div>
    </aside>
  )
}
