"use client"

import { OnOffSwitch } from "@/components/editor/controls/OnOffSwitch"
import { cn } from "@/lib/utils"

interface ToggleProps {
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export function Toggle({ label, description, checked, onChange }: ToggleProps) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 rounded-lg border p-3 text-sm transition-colors",
        checked
          ? "border-green-500/40 bg-green-50/60 text-foreground"
          : "border-red-200 bg-background text-muted-foreground"
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="grid gap-1">
          <span className="font-medium">{label}</span>
          {description ? <span className="text-xs leading-5 text-muted-foreground">{description}</span> : null}
        </span>
      </span>
      <OnOffSwitch checked={checked} onCheckedChange={onChange} label={label} />
    </div>
  )
}
