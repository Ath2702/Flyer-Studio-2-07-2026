"use client"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface ColorFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  className?: string
}

export function ColorField({ label, value, onChange, className }: ColorFieldProps) {
  return (
    <label className={cn("grid gap-2 text-sm font-medium", className)}>
      <span>{label}</span>
      <span className="grid grid-cols-[36px_minmax(0,1fr)] gap-2">
        <input
          aria-label={`${label} swatch`}
          className="h-8 w-9 cursor-pointer rounded-lg border bg-transparent p-1"
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <Input value={value} onChange={(event) => onChange(event.target.value)} className="font-mono text-xs uppercase" />
      </span>
    </label>
  )
}
