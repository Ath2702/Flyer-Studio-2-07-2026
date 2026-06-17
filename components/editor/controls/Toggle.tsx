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
        "flex items-start justify-between gap-4 rounded-lg border border-border bg-background p-3 text-sm transition-colors dark:border-zinc-800 dark:bg-zinc-900",
        checked ? "text-foreground dark:text-zinc-100" : "text-muted-foreground dark:text-zinc-400"
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="grid gap-1">
          <span className="font-medium">{label}</span>
          {description ? <span className="text-xs leading-5 text-muted-foreground dark:text-zinc-500">{description}</span> : null}
        </span>
      </span>
      <OnOffSwitch checked={checked} onCheckedChange={onChange} label={label} />
    </div>
  )
}
