"use client"

import { Slider } from "@/components/ui/slider"

interface LabeledSliderProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  suffix?: string
  onChange: (value: number) => void
}

function firstValue(value: number | readonly number[]) {
  return Array.isArray(value) ? value[0] ?? 0 : value
}

export function LabeledSlider({ label, value, min, max, step = 1, suffix = "", onChange }: LabeledSliderProps) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      <span className="flex items-center justify-between gap-3">
        <span>{label}</span>
        <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
          {value}
          {suffix}
        </span>
      </span>
      <Slider min={min} max={max} step={step} value={[value]} onValueChange={(next) => onChange(firstValue(next))} />
    </label>
  )
}
