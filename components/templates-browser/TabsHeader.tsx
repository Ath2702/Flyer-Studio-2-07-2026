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
    <div className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-muted/80 p-1.5 backdrop-blur-sm">
      <button
        type="button"
        className={cn("rounded-lg px-4 py-2 text-sm font-semibold transition-all duration-300", activeTab === "templates" ? "bg-background text-foreground shadow-md scale-[1.02]" : "text-foreground/60 hover:text-foreground hover:bg-background/50")}
        onClick={() => onChange("templates")}
      >
        Templates
      </button>
      <button
        type="button"
        className={cn("rounded-lg px-4 py-2 text-sm font-semibold transition-all duration-300", activeTab === "flyers" ? "bg-background text-foreground shadow-md scale-[1.02]" : "text-foreground/60 hover:text-foreground hover:bg-background/50")}
        onClick={() => onChange("flyers")}
      >
        My Flyers
      </button>
      <button type="button" className="flex cursor-not-allowed items-center rounded-lg px-4 py-2 text-sm font-semibold text-foreground/40 opacity-70" disabled>
        Shelf Tags <Badge variant="secondary" className="ml-2 bg-background/50 text-foreground/50 border-0">Coming Soon</Badge>
      </button>
    </div>
  )
}
