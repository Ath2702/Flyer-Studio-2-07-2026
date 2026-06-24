import { cn } from "@/lib/utils"

/**
 * FlyingFlyerHero — decorative, CSS-only animated flyer visual for the public
 * home page. No JS/hooks (server-safe), no animation dependencies; all motion
 * lives in `app/globals.css` (`hero-flyer-*` classes) and is disabled under
 * `prefers-reduced-motion`. Rendered as an absolutely-positioned, aria-hidden,
 * pointer-events-none layer so it never causes layout shift or horizontal
 * scroll (the parent `<main>` is `overflow-hidden`).
 */
export function FlyingFlyerHero({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        // Mobile/tablet: a soft visual behind the text (lower opacity).
        // Desktop (lg+): occupies the right ~50% of the hero.
        "pointer-events-none absolute inset-0 z-0 select-none opacity-50 sm:opacity-70 lg:left-auto lg:right-0 lg:w-1/2 lg:opacity-100",
        className
      )}
    >
      {/* Backdrop: red radial glow + dot texture + soft diagonal lines. */}
      <div className="absolute inset-0 hero-flyer-glow" />
      <div className="absolute inset-0 hero-flyer-dots" />
      <div className="absolute inset-0 hero-flyer-lines" />

      {/* Flyer stack — tilted, gently floating, assembling into place. */}
      <div className="absolute right-[-8%] top-1/2 w-[78%] max-w-[340px] -translate-y-1/2 rotate-[-8deg] sm:right-[4%] sm:w-[58%] lg:left-1/2 lg:right-auto lg:w-[74%] lg:-translate-x-1/2">
        <div className="hero-flyer-wrap relative aspect-[3/4] w-full">
          {/* Translucent offset sheets behind the main flyer. */}
          <div className="hero-flyer-sheet hero-flyer-sheet--back" />
          <div className="hero-flyer-sheet hero-flyer-sheet--mid" />

          {/* Main red-outlined flyer. */}
          <div className="hero-flyer-card flex h-full flex-col gap-3 p-4 sm:p-5">
            {/* Hero strip placeholder with offer label + logo mark. */}
            <div className="relative flex h-[26%] items-center justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#ed1648] to-[#b10f37] px-3 text-white shadow-inner">
              <div className="space-y-1">
                <div className="h-1.5 w-12 rounded-full bg-white/70" />
                <div className="h-3 w-20 rounded-full bg-white/90" />
                <div className="h-1.5 w-16 rounded-full bg-white/50" />
              </div>
              <svg viewBox="0 0 24 24" className="size-7 shrink-0 text-white/90" fill="none" aria-hidden>
                <path
                  d="M6 3h8l4 4v14H6z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                  fill="rgba(255,255,255,0.12)"
                />
                <path d="M14 3v4h4" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
              </svg>
            </div>

            {/* Mini product-card grid (hints AI/product-grid automation). */}
            <div className="grid flex-1 grid-cols-3 gap-2">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="hero-flyer-cell relative flex flex-col gap-1 rounded-lg border border-white/10 bg-white/[0.04] p-1.5"
                >
                  {/* Price badge circle. */}
                  <span className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-[#ed1648] text-[7px] font-black text-white shadow-md">
                    ₹{(index + 2) * 9}
                  </span>
                  {/* Product image placeholder. */}
                  <div className="flex-1 rounded-md bg-gradient-to-br from-white/12 to-white/[0.02]" />
                  {/* Name + price lines. */}
                  <div className="h-1 w-full rounded-full bg-white/25" />
                  <div className="h-1 w-2/3 rounded-full bg-white/15" />
                </div>
              ))}
            </div>

            {/* Footer line. */}
            <div className="flex items-center justify-between border-t border-white/10 pt-2">
              <div className="h-1.5 w-16 rounded-full bg-white/25" />
              <div className="h-3 w-12 rounded-full bg-[#ed1648]/70" />
            </div>
          </div>
        </div>
      </div>

      {/* Floating offer-card particles (desktop only, kept subtle). */}
      <div className="absolute inset-0 hidden lg:block">
        <FlyerParticle className="left-[14%] top-[24%]" />
        <FlyerParticle className="right-[16%] top-[34%]" />
        <FlyerParticle className="bottom-[20%] left-[26%]" />
        <FlyerParticle className="bottom-[28%] right-[24%]" />
      </div>
    </div>
  )
}

function FlyerParticle({ className }: { className?: string }) {
  return (
    <span className={cn("hero-flyer-particle absolute", className)}>
      <svg viewBox="0 0 24 28" className="size-5 text-[#ed1648]" fill="none" aria-hidden>
        <rect
          x="3"
          y="2"
          width="18"
          height="24"
          rx="3"
          stroke="currentColor"
          strokeWidth="1.4"
          fill="rgba(237,22,72,0.08)"
        />
        <path d="M7 8h10M7 12h10M7 16h6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    </span>
  )
}
