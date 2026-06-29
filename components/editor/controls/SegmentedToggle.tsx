"use client"

import { cn } from "@/lib/utils"

interface SegmentedToggleProps<T extends string | number> {
  label: string
  value: T
  options: Array<{ label: string; value: T }>
  onChange: (value: T) => void
  testIdPrefix?: string
}

export function SegmentedToggle<T extends string | number>({ label, value, options, onChange, testIdPrefix }: SegmentedToggleProps<T>) {
  return (
    <div className="grid gap-2">
      <div className="text-sm font-medium">{label}</div>
      <div className="grid overflow-hidden rounded-lg border bg-muted/40" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((option) => (
          <button
            key={String(option.value)}
            type="button"
            data-testid={testIdPrefix ? `${testIdPrefix}-${String(option.value)}` : undefined}
            className={cn(
              "min-h-8 border-r px-2 py-1 text-xs font-semibold leading-tight transition last:border-r-0",
              value === option.value ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-secondary"
            )}
            style={{ whiteSpace: option.label.includes("\n") ? "pre-line" : undefined }}
            onClick={() => onChange(option.value)}
          >
            <span className="truncate">{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
