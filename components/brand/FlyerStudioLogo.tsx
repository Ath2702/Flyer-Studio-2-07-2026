import Image from "next/image"

import { APP_BRAND } from "@/lib/brand"
import { cn } from "@/lib/utils"

interface FlyerStudioLogoProps {
  className?: string
  markOnly?: boolean
  tone?: "light" | "dark"
}

export function FlyerStudioLogo({ className, markOnly = false, tone = "light" }: FlyerStudioLogoProps) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <Image
        src={APP_BRAND.logoSrc}
        alt={APP_BRAND.logoAlt}
        width={320}
        height={108}
        className={cn("h-auto shrink-0 object-contain", markOnly ? "w-24" : "w-36", tone === "dark" && "drop-shadow-[0_2px_8px_rgba(0,0,0,0.28)]")}
        priority
      />
      {!markOnly ? (
        <div className="min-w-0 leading-none">
          <div className={cn("truncate text-sm font-bold", tone === "dark" ? "text-white" : "text-foreground")}>{APP_BRAND.name}</div>
          <div className={cn("mt-1 text-xs", tone === "dark" ? "text-white/62" : "text-muted-foreground")}>{APP_BRAND.subtitle}</div>
        </div>
      ) : null}
    </div>
  )
}
