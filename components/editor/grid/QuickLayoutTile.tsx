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
        "group grid gap-1.5 rounded-lg border bg-white p-2 text-left transition hover:-translate-y-0.5 hover:border-[#00AEEF] hover:bg-[#00AEEF]/5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00AEEF]/45",
        selected
          ? "border-[#ED1648] bg-[#FFF5F8] shadow-sm ring-2 ring-[#ED1648]/30"
          : "border-[#BFD9F3]"
      )}
      onClick={() => onClick(id)}
    >
      <div
        data-testid={`quick-layout-preview-${id}`}
        aria-hidden="true"
        className="relative h-16 overflow-hidden rounded-md border border-[#3151B7]/35 bg-[#EFF6FF]"
        style={{
          backgroundImage:
            "linear-gradient(90deg, rgba(49,81,183,0.16) 1px, transparent 1px), linear-gradient(180deg, rgba(49,81,183,0.16) 1px, transparent 1px)",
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
                "absolute rounded-[3px] border",
                isFeature
                  ? "border-[#1D4ED8] bg-[#2563EB] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.45)]"
                  : "border-[#60A5FA] bg-[#BFDBFE] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.8)]"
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
        <span className="truncate text-xs font-bold text-[#2D3340]">{label}</span>
        <span className="truncate text-[10px] leading-tight text-[#3151B7]">{description}</span>
      </span>
    </button>
  )
}
