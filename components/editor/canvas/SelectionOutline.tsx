"use client"

import { cn } from "@/lib/utils"

interface SelectionOutlineProps {
  label: string
  active: boolean
  hovered?: boolean
  className?: string
}

export function SelectionOutline({ label, active, hovered, className }: SelectionOutlineProps) {
  if (!active && !hovered) return null

  return (
    <div
      data-testid="selection-outline"
      className={cn(
        "selection-chrome pointer-events-none absolute inset-0 z-20 rounded-[inherit] border-2",
        active ? "border-blue-500" : "border-blue-500/30",
        className
      )}
    >
      {label ? (
        <div className="absolute left-2 top-2 rounded-full bg-blue-600 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">{label}</div>
      ) : null}
    </div>
  )
}
