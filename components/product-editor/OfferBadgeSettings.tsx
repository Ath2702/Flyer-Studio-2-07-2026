"use client"

import { AlertTriangle } from "lucide-react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import type { ProductState } from "@/lib/types"
import { cn } from "@/lib/utils"

interface OfferBadgeSettingsProps {
  state: ProductState
  onChange: (state: ProductState) => void
}

const badgeTypes = [
  { value: "percentage", label: "Percentage" },
  { value: "save", label: "SAVE" },
  { value: "custom", label: "Custom" },
] as const

export function OfferBadgeSettings({ state, onChange }: OfferBadgeSettingsProps) {
  const missingMrp = state.offer_badge.type === "percentage" && !state.override.regular_price

  return (
    <div className="grid gap-3 rounded-[8px] border p-3">
      <div className="font-semibold">Offer Badge</div>
      <RadioGroup
        value={state.offer_badge.type}
        onValueChange={(value) => onChange({ ...state, offer_badge: { ...state.offer_badge, type: value as ProductState["offer_badge"]["type"] } })}
        className="grid grid-cols-3 gap-3"
      >
        {badgeTypes.map((item) => (
          <Label
            key={item.value}
            htmlFor={`offer-badge-${item.value}`}
            className={cn(
              "relative cursor-pointer justify-center rounded-[8px] border-2 px-3 py-3 text-center text-sm font-medium transition",
              state.offer_badge.type === item.value && "border-primary bg-primary/5"
            )}
          >
            <RadioGroupItem
              id={`offer-badge-${item.value}`}
              value={item.value}
              className="sr-only"
              style={{ position: "absolute", opacity: 0, pointerEvents: "none" }}
            />
            {item.label}
          </Label>
        ))}
      </RadioGroup>
      {state.offer_badge.type === "custom" ? (
        <div className="grid gap-2">
          <Label>Custom badge text</Label>
          <Input
            value={state.offer_badge.custom_text ?? ""}
            maxLength={24}
            onChange={(event) => onChange({ ...state, offer_badge: { ...state.offer_badge, custom_text: event.target.value } })}
            placeholder="BUY 1 GET 1"
          />
        </div>
      ) : null}
      {missingMrp ? (
        <div className="flex items-start gap-2 rounded-[8px] border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          Add an MRP to calculate a percentage badge.
        </div>
      ) : null}
    </div>
  )
}
