"use client"

import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from "react"
import { Maximize2, Minus, Plus } from "lucide-react"

import { cn } from "@/lib/utils"

export type CanvasViewMode = "fit-page" | "fit-width" | "actual-size" | "manual"

interface CanvasFitInput {
  viewportWidth: number
  viewportHeight: number
  canvasWidth: number
  canvasHeight: number
  padding?: number
  bottomReservedSpace?: number
  viewMode?: CanvasViewMode
  manualScale?: number
  minScale?: number
  maxScale?: number
}

interface CanvasFit {
  scale: number
  displayWidth: number
  displayHeight: number
}

interface CanvasViewportProps {
  canvasWidth: number
  canvasHeight: number
  padding?: number
  className?: string
  children: ReactNode
}

const ZOOM_CONTROLS_CLEARANCE = 80

export function calculateCanvasFit({
  viewportWidth,
  viewportHeight,
  canvasWidth,
  canvasHeight,
  padding = 16,
  viewMode = "fit-page",
  manualScale = 1,
  minScale = 0.42,
  maxScale = 1,
}: CanvasFitInput): CanvasFit {
  const availableWidth = Math.max(viewportWidth - padding * 2, 0)
  const availableHeight = Math.max(viewportHeight - padding * 2, 0)
  const widthScale = canvasWidth > 0 ? availableWidth / canvasWidth : 1
  const heightScale = canvasHeight > 0 ? availableHeight / canvasHeight : 1
  const fitPageScale = Math.min(widthScale, heightScale)

  function cleanScale(value: number, fallback = 1) {
    return Number.isFinite(value) && value > 0 ? value : fallback
  }

  function clamp(value: number, min: number, max: number) {
    return Math.min(Math.max(value, min), max)
  }

  const scale =
    viewMode === "fit-width"
      ? Math.min(cleanScale(widthScale), maxScale)
      : viewMode === "actual-size"
        ? Math.min(1, maxScale)
        : viewMode === "manual"
          ? clamp(cleanScale(manualScale), minScale, maxScale)
          : Math.min(cleanScale(fitPageScale), maxScale)

  return {
    scale,
    displayWidth: canvasWidth * scale,
    displayHeight: canvasHeight * scale,
  }
}

export function CanvasViewport({
  canvasWidth,
  canvasHeight,
  padding = 16,
  className,
  children,
}: CanvasViewportProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(null)
  const [viewMode, setViewMode] = useState<CanvasViewMode>("fit-page")
  const [manualScale, setManualScale] = useState(1)

  useEffect(() => {
    const node = viewportRef.current
    if (!node) return

    function updateSize() {
      if (!node) return
      const rect = node.getBoundingClientRect()
      setViewport({ width: rect.width, height: rect.height })
    }

    updateSize()
    const observer = new ResizeObserver(updateSize)
    observer.observe(node)

    return () => observer.disconnect()
  }, [])

  const fit = useMemo(
    () =>
      viewport
        ? calculateCanvasFit({
            viewportWidth: viewport.width,
            viewportHeight: viewport.height,
            canvasWidth,
            canvasHeight,
            padding,
            bottomReservedSpace: ZOOM_CONTROLS_CLEARANCE,
            viewMode,
            manualScale,
          })
        : { scale: 1, displayWidth: canvasWidth, displayHeight: canvasHeight },
    [canvasHeight, canvasWidth, manualScale, padding, viewMode, viewport]
  )
  const stageAlignment = useMemo<Pick<CSSProperties, "alignItems" | "justifyContent">>(() => {
    if (!viewport) return { alignItems: "center", justifyContent: "center" }

    const availableWidth = Math.max(viewport.width - padding * 2, 0)
    const availableHeightBehindChrome = Math.max(viewport.height - padding * 2 - ZOOM_CONTROLS_CLEARANCE, 0)

    return {
      alignItems: fit.displayHeight > availableHeightBehindChrome ? "flex-start" : "center",
      justifyContent: fit.displayWidth > availableWidth ? "flex-start" : "center",
    }
  }, [fit.displayHeight, fit.displayWidth, padding, viewport])

  function setManualZoom(nextScale: number) {
    setManualScale(Math.min(Math.max(Number(nextScale.toFixed(2)), 0.42), 1))
    setViewMode("manual")
  }

  function setModeAndResetScroll(nextMode: CanvasViewMode) {
    setViewMode(nextMode)
    window.requestAnimationFrame(() => viewportRef.current?.scrollTo(0, 0))
  }

  useEffect(() => {
    function fitPage() {
      setModeAndResetScroll("fit-page")
    }

    window.addEventListener("shelfsnap:canvas-fit-page", fitPage)
    return () => window.removeEventListener("shelfsnap:canvas-fit-page", fitPage)
  }, [])

  return (
    <div className={cn("relative h-full min-h-0 w-full bg-[#eef0f3]", className)}>
      <div
        ref={viewportRef}
        data-testid="canvas-scroll-container"
        className="h-full min-h-0 w-full overflow-auto overscroll-contain"
        style={{
          paddingTop: padding,
          paddingRight: padding,
          paddingBottom: padding + ZOOM_CONTROLS_CLEARANCE,
          paddingLeft: padding,
        }}
      >
        <div className="flex min-h-full min-w-full" style={stageAlignment}>
          <div className="relative shrink-0 transition-[width,height] duration-150 ease-out" style={{ width: fit.displayWidth, height: fit.displayHeight }}>
            <div
              data-canvas-scale={fit.scale}
              className="absolute left-0 top-0 transition-transform duration-150 ease-out will-change-transform"
              style={{
                width: canvasWidth,
                height: canvasHeight,
                transform: `scale(${fit.scale})`,
                transformOrigin: "top left",
              }}
            >
              {children}
            </div>
          </div>
        </div>
      </div>
      <div className="pointer-events-none absolute bottom-3 right-3 z-30 flex justify-end">
        <div
          data-testid="canvas-zoom-controls"
          className="editor-chrome pointer-events-auto flex w-max max-w-[calc(100%-1.5rem)] items-center gap-1 rounded-lg border border-zinc-200 bg-white/95 p-1 text-xs font-semibold text-zinc-800 shadow-sm backdrop-blur"
          aria-label="Canvas zoom controls"
        >
          <button
            type="button"
            data-testid="canvas-zoom-out"
            className="inline-flex size-7 items-center justify-center rounded-md hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ED1648]/35"
            onClick={() => setManualZoom(fit.scale - 0.05)}
            title="Zoom out"
            aria-label="Zoom out"
          >
            <Minus className="size-3.5" aria-hidden />
          </button>
          <span data-testid="canvas-zoom-percent" className="min-w-10 text-center tabular-nums">
            {Math.round(fit.scale * 100)}%
          </span>
          <button
            type="button"
            data-testid="canvas-zoom-in"
            className="inline-flex size-7 items-center justify-center rounded-md hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ED1648]/35"
            onClick={() => setManualZoom(fit.scale + 0.05)}
            title="Zoom in"
            aria-label="Zoom in"
          >
            <Plus className="size-3.5" aria-hidden />
          </button>
          <span className="mx-1 h-5 w-px bg-zinc-200" aria-hidden />
          <button
            type="button"
            data-testid="canvas-fit-page"
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md px-2 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ED1648]/35",
              viewMode === "fit-page" && "bg-[#ED1648]/10 text-[#C70F39]"
            )}
            onClick={() => setModeAndResetScroll("fit-page")}
            title="Fit page"
          >
            <Maximize2 className="size-3.5" aria-hidden /> Fit
          </button>
          <button
            type="button"
            data-testid="canvas-fit-width"
            className={cn(
              "hidden h-7 rounded-md px-2 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ED1648]/35 2xl:inline-flex 2xl:items-center",
              viewMode === "fit-width" && "bg-[#ED1648]/10 text-[#C70F39]"
            )}
            onClick={() => setModeAndResetScroll("fit-width")}
            title="Fit width"
          >
            Width
          </button>
          <button
            type="button"
            data-testid="canvas-actual-size"
            className={cn(
              "hidden h-7 rounded-md px-2 tabular-nums hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ED1648]/35 2xl:inline-flex 2xl:items-center",
              viewMode === "actual-size" && "bg-[#ED1648]/10 text-[#C70F39]"
            )}
            onClick={() => setModeAndResetScroll("actual-size")}
            title="100%"
          >
            100%
          </button>
        </div>
      </div>
    </div>
  )
}
