import { APP_BRAND } from "@/lib/brand"
import { cn } from "@/lib/utils"

interface FlyerStudioLogoProps {
  className?: string
  markOnly?: boolean
  tone?: "light" | "dark"
}

// Renders the FLYER STUDIYO brand mark (sheet outline with two red corner folds).
// `tone` controls the outline color: "light" = adapts to surrounding text color
// (good on white-ish backgrounds), "dark" = forces white outline (good on
// dark surfaces like the auth showcase or sidebar header).
export function FlyerStudioLogo({ className, markOnly = false, tone = "light" }: FlyerStudioLogoProps) {
  const outlineClass =
    tone === "dark"
      ? "text-white"
      : "text-zinc-900 dark:text-white"

  return (
    <div className={cn("flex min-w-0 items-center gap-2", className)}>
      <svg
        viewBox="0 0 32 36"
        className={cn("shrink-0", markOnly ? "size-10" : "size-9", outlineClass)}
        fill="none"
        aria-hidden
      >
        <path d="M4 3 L20 3 L28 11 L28 25 L20 33 L4 33 Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M20 3 L28 11 L20 11 Z" fill="#ED1648" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M28 25 L20 33 L20 25 Z" fill="#ED1648" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
      {!markOnly ? (
        <span className={cn("text-base font-black tracking-[0.04em] leading-none", outlineClass)}>
          FLYER <span className="text-primary">STUDIYO</span>
        </span>
      ) : null}
      <span className="sr-only">{APP_BRAND.name}</span>
    </div>
  )
}
