import { Sparkles } from "lucide-react"

import { FlyerStudioLogo } from "@/components/brand/FlyerStudioLogo"
import { cn } from "@/lib/utils"

interface StudioLoadingVisualProps {
  className?: string
  compact?: boolean
  message?: string
}

export function StudioLoadingVisual({
  className,
  compact = false,
  message = "Your flyer is getting ready...",
}: StudioLoadingVisualProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "relative grid min-h-[320px] place-items-center overflow-hidden bg-background",
        compact ? "min-h-[220px] rounded-[8px]" : "h-[calc(100vh-64px)]",
        className
      )}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/2 size-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/12 blur-3xl animate-soft-pulse" />
        <div className="absolute left-[18%] top-[24%] grid size-11 place-items-center rounded-[10px] border border-border/60 bg-card/80 text-primary shadow-xl animate-rise-in">
          <Sparkles className="size-5" aria-hidden />
        </div>
        <div className="absolute bottom-[18%] right-[18%] grid size-10 place-items-center rounded-[10px] border border-border/60 bg-card/80 text-accent-foreground shadow-xl animate-rise-in [animation-delay:140ms]">
          <Sparkles className="size-4" aria-hidden />
        </div>
      </div>

      <div className="relative z-10 grid w-[min(420px,88vw)] justify-items-center gap-5 rounded-[10px] border border-border bg-card/95 px-6 py-7 text-center shadow-xl shadow-primary/10 animate-scale-in">
        <div className="grid size-20 place-items-center rounded-full bg-foreground shadow-lg shadow-black/20 ring-8 ring-accent/25">
          <FlyerStudioLogo markOnly tone="dark" className="size-11" />
        </div>
        <div>
          <div className="text-lg font-black text-foreground">{message}</div>
          <div className="mt-2 text-sm font-medium text-muted-foreground">Preparing template, products, images, and canvas.</div>
        </div>
        <div className="loading-track" aria-hidden>
          <span />
        </div>
      </div>
    </div>
  )
}
