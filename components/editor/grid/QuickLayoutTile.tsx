"use client"

import { Check } from "lucide-react"

import { getCardSizeKind, type GridLayoutCell, type QuickGridLayoutId } from "@/lib/grid-layouts"
import { cn } from "@/lib/utils"

interface QuickLayoutTileProps {
  id: QuickGridLayoutId
  label: string
  description: string
  previewCells: GridLayoutCell[]
  selected: boolean
  onClick: (id: QuickGridLayoutId) => void
}

export function QuickLayoutTile({ id, label, description, previewCells, selected, onClick }: QuickLayoutTileProps) {
  return (
    <button
      type="button"
      data-testid={`quick-layout-tile-${id}`}
      aria-label={`${label}. ${description}`}
      aria-pressed={selected}
      className={cn(
        "group grid gap-1.5 rounded-lg border bg-white p-2 text-left transition hover:-translate-y-0.5 hover:border-[#ED1648] hover:bg-[#FFF5F8] hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ED1648]/40 dark:bg-zinc-950 dark:hover:border-rose-500 dark:hover:bg-rose-500/10 dark:focus-visible:ring-rose-500/45",
        selected
          ? "border-[#ED1648] bg-[#FFF5F8] shadow-sm ring-2 ring-[#ED1648]/30 dark:bg-rose-950/30"
          : "border-amber-200 dark:border-zinc-800"
      )}
      onClick={() => onClick(id)}
    >
      <div
        data-testid={`quick-layout-preview-${id}`}
        aria-hidden="true"
        className="relative h-16 overflow-hidden rounded-md border border-amber-300/60 bg-[#FEFCE8] bg-[linear-gradient(90deg,rgba(202,138,4,0.12)_1px,transparent_1px),linear-gradient(180deg,rgba(202,138,4,0.12)_1px,transparent_1px)] dark:border-zinc-700 dark:bg-zinc-900 dark:bg-[linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(180deg,rgba(255,255,255,0.05)_1px,transparent_1px)]"
        style={{
          backgroundSize: "20% 33.333%",
        }}
      >
        {previewCells.map((cell) => {
          const sizeKind = getCardSizeKind(cell)
          const isFeature = sizeKind === "large" || sizeKind === "wide" || sizeKind === "tall"
          return (
            <span
              key={cell.slot_index}
              data-testid={`quick-layout-preview-cell-${id}-${cell.slot_index}`}
              className={cn(
                "absolute rounded-[3px]",
                isFeature
                  // Hero / feature product → thin red outline so the highlighted
                  // card is identifiable against the light-yellow grid (kept 1px
                  // and soft so it reads smooth, not heavy).
                  ? "border border-[#ED1648]/80 bg-white dark:bg-zinc-800"
                  : "border border-amber-300/60 bg-white/95 dark:border-zinc-600 dark:bg-zinc-700"
              )}
              style={{
                left: `${cell.x * 100}%`,
                top: `${cell.y * 100}%`,
                width: `${cell.w * 100}%`,
                height: `${cell.h * 100}%`,
              }}
            />
          )
        })}
        {selected ? (
          <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-[#ED1648] text-white shadow-sm ring-1 ring-white">
            <Check className="size-3" />
          </span>
        ) : null}
      </div>
      <span className="grid min-w-0 gap-0.5">
        <span className="truncate text-xs font-bold text-[#2D3340] dark:text-zinc-100">{label}</span>
        <span className="truncate text-[10px] leading-tight text-[#3151B7] dark:text-zinc-400">{description}</span>
      </span>
    </button>
  )
}
