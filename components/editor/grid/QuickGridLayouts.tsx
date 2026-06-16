"use client"

import { LayoutGrid } from "lucide-react"
import { useMemo } from "react"

import { QuickLayoutTile } from "@/components/editor/grid/QuickLayoutTile"
import { QUICK_GRID_LAYOUTS, getQuickGridLayout, type QuickGridLayoutId } from "@/lib/grid-layouts"

interface QuickGridLayoutsProps {
  activeLayoutId?: QuickGridLayoutId
  productCount?: number
  onApply: (id: QuickGridLayoutId) => void
}

export function QuickGridLayouts({ activeLayoutId, productCount = 15, onApply }: QuickGridLayoutsProps) {
  const previewSlotCount = Math.max(1, Math.min(15, Math.floor(Number.isFinite(productCount) ? productCount : 15)))
  const previews = useMemo(
    () => new Map(QUICK_GRID_LAYOUTS.map((layout) => [layout.id, getQuickGridLayout(layout.id, previewSlotCount).cells])),
    [previewSlotCount]
  )

  return (
    <section className="grid gap-3 rounded-lg border border-border dark:border-zinc-800 bg-[#F7FBFF] dark:bg-zinc-900 p-3">
      <div className="grid gap-1">
        <div className="flex items-center gap-2 text-sm font-bold text-[#2D3340] dark:text-zinc-100">
          <LayoutGrid className="size-4 text-[#00AEEF] dark:text-blue-400" />
          Quick Layouts
        </div>
        <p className="text-xs leading-snug text-[#3151B7] dark:text-zinc-400">Click a pattern to instantly arrange your products.</p>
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
