"use client"

import { Button } from "@/components/ui/button"

export const categories = ["All", "New", "Best Picks", "Festival", "Weekend Offer", "Combo Offer", "Limited Time", "Trending", "Supermarket"]

export function CategoryFilter({ active, onChange }: { active: string; onChange: (value: string) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-2">
      {categories.map((category) => (
        <Button key={category} size="sm" variant={active === category ? "default" : "outline"} className={category === "New" ? "bg-[#ff3038] text-white hover:bg-[#e12830]" : undefined} onClick={() => onChange(category)}>
          {category}
        </Button>
      ))}
    </div>
  )
}
