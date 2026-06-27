"use client"

import { cn } from "@/lib/utils"

export type TemplatesTab = "templates" | "flyers" | "shelf-tags"

interface TabsHeaderProps {
  activeTab: TemplatesTab
  onChange: (tab: TemplatesTab) => void
}

export function TabsHeader({ activeTab, onChange }: TabsHeaderProps) {
  return (
    <div className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-[8px] border bg-card p-1 shadow-sm">
      <button
        type="button"
        className={cn(
          "h-8 rounded-[8px] px-3 text-sm font-semibold transition-all duration-200",
          activeTab === "templates" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground"
        )}
        onClick={() => onChange("templates")}
      >
        Templates
      </button>
      <button
        type="button"
        className={cn(
          "h-8 rounded-[8px] px-3 text-sm font-semibold transition-all duration-200",
          activeTab === "flyers" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground"
        )}
        onClick={() => onChange("flyers")}
      >
        My Flyers
      </button>
      <button type="button" className="flex h-8 cursor-not-allowed items-center rounded-[8px] px-3 text-sm font-semibold text-muted-foreground opacity-70" disabled>
        Shelf Tags <span className="ml-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground/70">Soon</span>
      </button>
    </div>
  )
}
