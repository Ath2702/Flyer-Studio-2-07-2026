"use client"

import { useEffect, useMemo } from "react"

import { CanvasViewport } from "@/components/editor/CanvasViewport"
import { ScreenshotGuard } from "@/components/app/ScreenshotGuard"
import { FooterZone } from "@/components/editor/canvas/FooterZone"
import { HeroZone } from "@/components/editor/canvas/HeroZone"
import { ProductGridZone } from "@/components/editor/canvas/ProductGridZone"
import { useLocalEntitlements } from "@/lib/billing/entitlements"
import { useAccountAccess } from "@/lib/billing/account-access"
import { useEditorStore } from "@/lib/editor-store"
import { getPaperDimensions } from "@/lib/flyer"
import { resolveFlyerSurfacePalette } from "@/lib/flyer/palette-resolver"
import { fontClassFor, useLang } from "@/lib/i18n"
import { cn } from "@/lib/utils"

export function CanvasPreview() {
  const selectElement = useEditorStore((state) => state.selectElement)
  const paperSize = useEditorStore((state) => state.paperSize)
  const zones = useEditorStore((state) => state.zones)
  const lang = useLang()
  const { entitlements } = useLocalEntitlements()
  const { access } = useAccountAccess()
  const dimensions = getPaperDimensions(paperSize)
  const surfacePalette = useMemo(() => (zones ? resolveFlyerSurfacePalette(zones) : undefined), [zones])
  const showWatermark = access?.status === "trial" ? false : entitlements.watermark_required_on_preview

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        selectElement({ type: "none" })
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [selectElement])

  return (
    <div className="relative h-full min-h-0 w-full">
      <ScreenshotGuard>
        <CanvasViewport canvasWidth={dimensions.width} canvasHeight={dimensions.height} padding={16}>
          <div
            className="h-full"
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                selectElement({ type: "none" })
              }
            }}
          >
            <div
              id="flyer-canvas"
              lang={lang}
              className={cn("relative grid overflow-hidden bg-white shadow-[0_18px_45px_rgba(15,23,42,0.14)] ring-1 ring-black/10", fontClassFor(lang))}
              style={{ width: dimensions.width, height: dimensions.height, gridTemplateRows: "40% 50% 10%" }}
            >
              <HeroZone />
              <ProductGridZone showWatermark={showWatermark} surfacePalette={surfacePalette} />
              <FooterZone surfacePalette={surfacePalette} />
            </div>
          </div>
        </CanvasViewport>
      </ScreenshotGuard>
    </div>
  )
}
