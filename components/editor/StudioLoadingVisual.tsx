import Image from "next/image"
import { Sparkles } from "lucide-react"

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
    message = "Opening your flyer template...",
}: StudioLoadingVisualProps) {
    return (
        <div
            role="status"
            aria-live="polite"
            className={cn(
                "relative grid place-items-center overflow-hidden bg-background",
                compact ? "h-full w-full rounded-[8px]" : "min-h-[320px] h-[calc(100vh-64px)]",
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

            <div className={cn(
                "relative z-10 grid w-full justify-items-center text-center animate-scale-in",
                compact
                    ? "gap-3 px-2 py-2"
                    : "w-[min(460px,88vw)] gap-6 rounded-[14px] border border-border bg-card/95 px-8 py-10 shadow-xl shadow-primary/10"
            )}>
                <div className={cn(
                    "flex w-full items-center justify-center rounded-[12px] bg-zinc-100 shadow-inner dark:bg-[#0a0a0a]",
                    compact ? "h-14 max-w-[160px] bg-transparent shadow-none dark:bg-transparent" : "h-28 max-w-[320px]"
                )}>
                    <Image
                        src={APP_BRAND.logoSrc}
                        alt={APP_BRAND.logoAlt}
                        width={320}
                        height={108}
                        className={cn(
                            "w-auto object-contain invert hue-rotate-180 saturate-200 transition-all duration-300 dark:invert-0 dark:hue-rotate-0 dark:saturate-100 dark:drop-shadow-[0_2px_8px_rgba(0,0,0,0.28)]",
                            compact ? "h-6" : "h-12"
                        )}
                        priority
                    />
                </div>
                <div className="grid gap-1.5 px-2">
                    <div className={cn("font-black text-foreground", compact ? "text-sm" : "text-xl")}>{message}</div>
                    {!compact && (
                        <div className="text-sm font-medium text-muted-foreground">Preparing template, products, images, and canvas.</div>
                    )}
                </div>
                <div className={cn(
                    "loading-track w-full rounded-full bg-muted overflow-hidden",
                    compact ? "mt-1 max-w-[120px] h-1.5" : "mt-2 max-w-[260px] h-2"
                )} aria-hidden>
                    <span className="block h-full w-full bg-[#ED1648] origin-left animate-loading-bar" />
                </div>
            </div>
        </div>
    )
}
