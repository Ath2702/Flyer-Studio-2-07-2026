"use client"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export type TemplatesTab = "templates" | "flyers" | "shelf-tags"

interface TabsHeaderProps {
  activeTab: TemplatesTab
  onChange: (tab: TemplatesTab) => void
}

export function TabsHeader({ activeTab, onChange }: TabsHeaderProps) {
  return (
    <div className="mb-5 flex w-fit max-w-full gap-1 overflow-x-auto rounded-[8px] border bg-card p-1 shadow-sm">
      <button
        type="button"
        className={cn(
          "rounded-[8px] px-3 py-2 text-sm font-semibold transition-all duration-200",
          activeTab === "templates" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground"
        )}
        onClick={() => onChange("templates")}
      >
        Templates
      </button>
      <button
        type="button"
        className={cn(
          "rounded-[8px] px-3 py-2 text-sm font-semibold transition-all duration-200",
          activeTab === "flyers" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground"
        )}
        onClick={() => onChange("flyers")}
      >
        My Flyers
      </button>
      <button type="button" className="flex cursor-not-allowed items-center rounded-[8px] px-3 py-2 text-sm font-semibold text-muted-foreground opacity-70" disabled>
        Shelf Tags <Badge className="ml-2 bg-background text-muted-foreground">Coming Soon</Badge>
      </button>
    </div>
  )
}
