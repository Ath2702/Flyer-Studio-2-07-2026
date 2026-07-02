"use client"

import { LayoutGrid } from "lucide-react"
import { useMemo } from "react"

import { QuickLayoutTile } from "@/components/editor/grid/QuickLayoutTile"
import { getQuickGridLayoutPreviewCells } from "@/components/editor/grid/quick-layout-preview-cells"
import { QUICK_GRID_LAYOUTS, type QuickGridLayoutId } from "@/lib/grid-layouts"

interface QuickGridLayoutsProps {
  activeLayoutId?: QuickGridLayoutId
  productCount?: number
  onApply: (id: QuickGridLayoutId) => void
}

export function QuickGridLayouts({ activeLayoutId, productCount = 15, onApply }: QuickGridLayoutsProps) {
  const previewSlotCount = Math.max(1, Math.min(15, Math.floor(Number.isFinite(productCount) ? productCount : 15)))
  const previews = useMemo(
    () => new Map(QUICK_GRID_LAYOUTS.map((layout) => [layout.id, getQuickGridLayoutPreviewCells(layout.id, previewSlotCount)])),
    [previewSlotCount]
  )

  return (
    <section className="grid gap-3 rounded-lg border border-border bg-amber-50/40 p-3 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="grid gap-1">
        <div className="flex items-center gap-2 text-sm font-bold text-[#2D3340] dark:text-zinc-100">
          <LayoutGrid className="size-4 text-[#ED1648] dark:text-rose-400" />
          Quick Layouts
        </div>
        <p className="text-xs leading-snug text-muted-foreground">Click a pattern to instantly arrange your products.</p>
      </div>
      <div className="grid max-h-[360px] grid-cols-2 gap-2 overflow-y-auto pr-1">
        {QUICK_GRID_LAYOUTS.map((layout) => (
          <QuickLayoutTile
            key={layout.id}
            id={layout.id}
            label={layout.label}
            description={layout.description}
            previewCells={previews.get(layout.id) ?? []}
            selected={activeLayoutId === layout.id}
            onClick={onApply}
          />
        ))}
      </div>
    </section>
  )
}
