import { FileText, Sparkles } from "lucide-react"

import { APP_BRAND } from "@/lib/brand"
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
        "relative grid min-h-[320px] place-items-center overflow-hidden bg-[#FFF8E1]",
        compact ? "min-h-[220px] rounded-[8px]" : "h-[calc(100vh-64px)]",
        className
      )}
    >
      <div className="pointer-events-none absolute inset-0 opacity-70">
        <span className="flying-flyer flying-flyer-a"><FileText aria-hidden /></span>
        <span className="flying-flyer flying-flyer-b"><FileText aria-hidden /></span>
        <span className="flying-flyer flying-flyer-c"><Sparkles aria-hidden /></span>
      </div>

      <div className="relative z-10 grid w-[min(420px,88vw)] justify-items-center gap-5 rounded-[10px] border border-[#ED1648]/15 bg-white/92 px-6 py-7 text-center shadow-xl shadow-[#ED1648]/10">
        <div className="grid size-20 place-items-center rounded-full bg-[#0B0B0F] shadow-lg shadow-black/25 ring-8 ring-[#FFD700]/25">
          {/* Logo art is white-on-transparent, so it needs the dark badge; crop to the left mark like FlyerStudioLogo markOnly */}
          <div className="h-11 w-11 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={APP_BRAND.logoSrc} alt={APP_BRAND.logoAlt} className="h-full w-[130px] max-w-none object-contain object-left" />
          </div>
        </div>
        <div>
          <div className="text-lg font-black text-[#2D3340]">{message}</div>
          <div className="mt-2 text-sm font-medium text-muted-foreground">Preparing template, products, images, and canvas.</div>
        </div>
        <div className="loading-track" aria-hidden>
          <span />
        </div>
      </div>
    </div>
  )
}
