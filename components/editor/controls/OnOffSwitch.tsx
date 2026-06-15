"use client"

import { cn } from "@/lib/utils"

interface OnOffSwitchProps {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  label?: string
  disabled?: boolean
}

export function OnOffSwitch({ checked, onCheckedChange, label, disabled = false }: OnOffSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={cn(
        "relative inline-flex h-7 w-[62px] shrink-0 items-center rounded-full border border-transparent px-1 text-[10px] font-black uppercase tracking-normal text-white shadow-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "justify-start bg-[#10B981]" : "justify-end bg-[#EF4444]"
      )}
      onClick={() => onCheckedChange(!checked)}
    >
      <span className={cn("z-10 w-7 text-center", checked ? "pl-0.5" : "pr-0.5")}>{checked ? "ON" : "OFF"}</span>
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-1 top-1 size-5 rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-[34px]" : "translate-x-0"
        )}
      />
    </button>
  )
}
