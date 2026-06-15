"use client"

import { Download, Grid3X3, ImageIcon, LayoutGrid, Palette, ShoppingBag, Store, Type } from "lucide-react"

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useEditorStore, type ActiveTool } from "@/lib/editor-store"
import { cn } from "@/lib/utils"

const tools: Array<{ tool: ActiveTool; label: string; Icon: typeof ShoppingBag }> = [
  { tool: "templates", label: "Templates", Icon: LayoutGrid },
  { tool: "products", label: "Products", Icon: ShoppingBag },
  { tool: "grid", label: "Grid", Icon: Grid3X3 },
  { tool: "images", label: "Images", Icon: ImageIcon },
  { tool: "text", label: "Text", Icon: Type },
  { tool: "colors", label: "Colors", Icon: Palette },
  { tool: "store", label: "Store", Icon: Store },
  { tool: "export", label: "Export", Icon: Download },
]

export function LeftSidebar({ className, variant = "rail" }: { className?: string; variant?: "rail" | "bar" }) {
  const activeTool = useEditorStore((state) => state.activeTool)
  const setActiveTool = useEditorStore((state) => state.setActiveTool)

  return (
    <TooltipProvider>
      <nav
        className={cn(
          variant === "rail"
            ? "flex w-[72px] shrink-0 flex-col border-r bg-background"
            : "fixed inset-x-0 bottom-0 z-30 grid grid-cols-8 border-t bg-background lg:hidden",
          className
        )}
        aria-label="Flyer editor tools"
      >
        {tools.map(({ tool, label, Icon }) => {
          const active = activeTool === tool
          const button = (
            <button
              type="button"
              data-testid={`tool-${tool}`}
              className={cn(
                "flex w-full cursor-pointer flex-col items-center gap-1 py-3 transition",
                active ? "border-l-2 border-primary bg-primary/10 text-primary" : "border-l-2 border-transparent text-muted-foreground hover:bg-secondary",
                variant === "bar" && "border-l-0 border-t-2 py-2"
              )}
              onClick={() => setActiveTool(tool)}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="size-5" aria-hidden />
              <span className="max-w-full truncate px-1 text-[10px] font-semibold leading-tight">{label}</span>
            </button>
          )

          return (
            <Tooltip key={tool}>
              <TooltipTrigger render={button} />
              <TooltipContent side={variant === "rail" ? "right" : "top"}>{label}</TooltipContent>
            </Tooltip>
          )
        })}
      </nav>
    </TooltipProvider>
  )
}
