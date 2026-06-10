"use client"

import { Plus } from "lucide-react"

import { cn } from "@/lib/utils"

interface AddProductSlotProps {
  slotIndex: number
  compact?: boolean
  onAdd: (slotIndex: number) => void
}

export function AddProductSlot({ slotIndex, compact, onAdd }: AddProductSlotProps) {
  return (
    <button
      type="button"
      data-testid={`add-product-slot-${slotIndex}`}
      className={cn(
        "selection-chrome add-product-slot group flex h-full min-h-[72px] w-full flex-col items-center justify-center gap-2 rounded-[8px] border border-dashed border-[#ED1648]/45 bg-white/88 p-2 text-center text-[#2D3340] transition hover:border-[#ED1648] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ED1648]/40",
        compact && "gap-1"
      )}
      onClick={(event) => {
        event.stopPropagation()
        onAdd(slotIndex)
      }}
    >
      <span className="grid size-8 place-items-center rounded-full bg-[#ED1648]/10 text-[#ED1648] transition group-hover:bg-[#ED1648] group-hover:text-white">
        <Plus className="size-4" aria-hidden />
      </span>
      <span className={cn("text-xs font-black", compact && "text-[10px]")}>Add Product</span>
    </button>
  )
}
