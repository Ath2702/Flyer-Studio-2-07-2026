"use client"

import { useEffect, useRef } from "react"
import { usePathname } from "next/navigation"

export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const scrollerRef = useRef<HTMLDivElement>(null)
  const locomotiveRef = useRef<InstanceType<typeof import("locomotive-scroll").default> | null>(null)

  // Skip smooth scroll in studio editor to not break canvas DnD
  const isStudio = pathname?.startsWith("/studio")

  useEffect(() => {
    if (isStudio || !scrollerRef.current) return

    let cancelled = false

    async function init() {
      const LocomotiveScroll = (await import("locomotive-scroll")).default
      if (cancelled || !scrollerRef.current) return

      locomotiveRef.current = new LocomotiveScroll({
        el: scrollerRef.current,
        smooth: true,
        smartphone: { smooth: true },
        tablet: { smooth: true },
      } as any)
    }

    void init()

    return () => {
      cancelled = true
      try {
        locomotiveRef.current?.destroy()
      } catch {
        // Ignore destroy errors on cleanup
      }
      locomotiveRef.current = null
    }
  }, [pathname, isStudio])

  if (isStudio) {
    return <>{children}</>
  }

  return (
    <div ref={scrollerRef} data-scroll-container>
      {children}
    </div>
  )
}
