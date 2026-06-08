"use client"

import { Slider } from "@/components/ui/slider"

interface SizeSliderProps {
  label: string
  value: number
  onChange: (value: number) => void
}

function firstValue(value: number | readonly number[]) {
  return Array.isArray(value) ? value[0] ?? 0 : value
}

export function SizeSlider({ label, value, onChange }: SizeSliderProps) {
  return (
    <label className="grid gap-2 text-sm font-semibold">
      {label}: {value}%
      <Slider min={-40} max={40} step={5} value={[value]} onValueChange={(next) => onChange(firstValue(next))} />
      <div className="flex justify-between text-[10px] font-medium text-muted-foreground">
        {[-40, -20, 0, 20, 40].map((tick) => (
          <span key={tick}>{tick}%</span>
        ))}
      </div>
    </label>
  )
}
