"use client"

import { Switch } from "@/components/ui/switch"

interface ToggleProps {
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export function Toggle({ label, description, checked, onChange }: ToggleProps) {
  return (
    <label className="flex items-start justify-between gap-4 rounded-lg border bg-background p-3 text-sm">
      <span className="grid gap-1">
        <span className="font-medium">{label}</span>
        {description ? <span className="text-xs leading-5 text-muted-foreground">{description}</span> : null}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  )
}
