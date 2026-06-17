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
    <div className={cn("flex min-w-0 items-center", className)}>
      <div className={cn("relative shrink-0 overflow-hidden", markOnly ? "h-10 w-10" : "h-12 w-36")}>
        <Image
          src={markOnly ? APP_BRAND.logoMarkSrc : APP_BRAND.logoSrc}
          alt={APP_BRAND.logoAlt}
          width={markOnly ? 512 : 320}
          height={markOnly ? 512 : 108}
          className={cn(
            "h-full object-contain invert hue-rotate-180 saturate-200 dark:invert-0 dark:hue-rotate-0 dark:saturate-100 transition-all duration-300",
            markOnly ? "w-full" : "w-full max-w-none object-left",
            tone === "dark" && "drop-shadow-[0_2px_8px_rgba(0,0,0,0.28)]"
          )}
          priority
        />
      </div>
      <span className="sr-only">{APP_BRAND.name}</span>
    </div>
  )
}
