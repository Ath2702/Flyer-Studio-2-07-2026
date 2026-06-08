"use client"

import { Grid3X3, ImageIcon, Palette, Type } from "lucide-react"

import { cn } from "@/lib/utils"

const tools = [
  { id: "images", label: "Images", icon: ImageIcon },
  { id: "text", label: "Text", icon: Type },
  { id: "colors", label: "Colors", icon: Palette },
  { id: "grid", label: "Grid", icon: Grid3X3 },
] as const

export type StudioTool = (typeof tools)[number]["id"]

interface ToolSidebarProps {
  activeTool: StudioTool
  onChange: (tool: StudioTool) => void
  className?: string
  variant?: "rail" | "bar"
}

export function ToolSidebar({ activeTool, onChange, className, variant = "rail" }: ToolSidebarProps) {
  return (
    <aside
      className={cn(
        variant === "rail"
          ? "flex flex-col items-center gap-3 border-r bg-background py-4"
          : "flex items-center justify-around border-t bg-background px-3 py-2",
        className
      )}
    >
      {tools.map((tool) => {
        const Icon = tool.icon
        const active = activeTool === tool.id

        return (
          <button
            key={tool.id}
            type="button"
            className={cn(
              "flex h-14 w-14 flex-col items-center justify-center gap-1 rounded-[8px] text-[11px] font-semibold transition",
              active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
            onClick={() => onChange(tool.id)}
            aria-pressed={active}
            title={tool.label}
          >
            <Icon className="size-5" aria-hidden />
            <span>{tool.label}</span>
          </button>
        )
      })}
    </aside>
  )
}
