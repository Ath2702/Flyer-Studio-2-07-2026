"use client"

import { Slider } from "@/components/ui/slider"

interface FontSizeSliderProps {
  value: number
  onChange: (value: number) => void
}

function firstValue(value: number | readonly number[]) {
  return Array.isArray(value) ? value[0] ?? 0 : value
}

export function FontSizeSlider({ value, onChange }: FontSizeSliderProps) {
  return (
    <label className="grid gap-2 text-sm font-semibold">
      Product Name Font Size: {value}%
      <Slider min={-100} max={100} step={25} value={[value]} onValueChange={(next) => onChange(firstValue(next))} />
      <div className="flex justify-between text-[10px] font-medium text-muted-foreground">
        {[-100, -50, 0, 50, 100].map((tick) => (
          <span key={tick}>{tick}%</span>
        ))}
      </div>
    </label>
  )
}
