"use client"

import { Button } from "@/components/ui/button"
import type { PaperSize } from "@/lib/types"

interface PaperSizeSelectorProps {
  value: PaperSize
  onChange: (size: PaperSize) => void
}

export function PaperSizeSelector({ value, onChange }: PaperSizeSelectorProps) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {(["A5", "A4", "A3"] as const).map((size) => (
        <Button key={size} type="button" variant={value === size ? "default" : "outline"} onClick={() => onChange(size)}>
          {size}
        </Button>
      ))}
    </div>
  )
}
