"use client"

import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

interface ToggleProps {
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export function Toggle({ label, description, checked, onChange }: ToggleProps) {
  return (
    <label
      className={cn(
        "flex items-start justify-between gap-4 rounded-lg border p-3 text-sm transition-colors",
        checked
          ? "border-green-500/40 bg-green-50/60 text-foreground"
          : "border-border bg-background text-muted-foreground"
      )}
    >
      <span className="flex items-center gap-2">
        <span
          className={cn(
            "mt-0.5 size-2 shrink-0 rounded-full transition-colors",
            checked ? "bg-green-500" : "bg-muted-foreground/30"
          )}
        />
        <span className="grid gap-1">
          <span className="font-medium">{label}</span>
          {description ? <span className="text-xs leading-5 text-muted-foreground">{description}</span> : null}
        </span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  )
}
