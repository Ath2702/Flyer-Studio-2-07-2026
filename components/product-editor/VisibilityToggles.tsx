"use client"

import { Switch } from "@/components/ui/switch"
import type { ProductState } from "@/lib/types"

interface VisibilityTogglesProps {
  value: ProductState["visibility"]
  onChange: (value: ProductState["visibility"]) => void
}

const visibilityItems = [
  { key: "show_price", label: "Show Price" },
  { key: "show_mrp_label", label: "Show MRP Label" },
  { key: "show_offer_badge", label: "Show Offer Badge" },
] as const

export function VisibilityToggles({ value, onChange }: VisibilityTogglesProps) {
  return (
    <div className="rounded-[8px] border p-3">
      <div className="mb-3 font-semibold">Visibility Settings</div>
      {visibilityItems.map(({ key, label }) => (
        <div key={key} className="flex items-center justify-between border-t py-3 first:border-t-0">
          <div>
            <div className="font-medium">{label}</div>
            <div className="text-xs text-muted-foreground">Display this element on the flyer</div>
          </div>
          <Switch checked={value[key]} onCheckedChange={(checked) => onChange({ ...value, [key]: checked })} />
        </div>
      ))}
    </div>
  )
}
