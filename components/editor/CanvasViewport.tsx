"use client"

import { createElement, type ReactNode, useEffect, useMemo, useRef, useState } from "react"

import { cn } from "@/lib/utils"

interface CanvasFitInput {
  viewportWidth: number
  viewportHeight: number
  canvasWidth: number
  canvasHeight: number
  padding?: number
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

export function calculateCanvasFit({
  viewportWidth,
  viewportHeight,
  canvasWidth,
  canvasHeight,
  padding = 24,
}: CanvasFitInput): CanvasFit {
  const availableWidth = Math.max(viewportWidth - padding * 2, 0)
  const availableHeight = Math.max(viewportHeight - padding * 2, 0)
  const widthScale = canvasWidth > 0 ? availableWidth / canvasWidth : 1
  const heightScale = canvasHeight > 0 ? availableHeight / canvasHeight : 1
  const rawScale = Math.min(widthScale, heightScale, 1)
  const scale = Number.isFinite(rawScale) && rawScale > 0 ? rawScale : 1

  return {
    scale,
    displayWidth: canvasWidth * scale,
    displayHeight: canvasHeight * scale,
  }
}

export function CanvasViewport({
  canvasWidth,
  canvasHeight,
  padding = 24,
  className,
  children,
}: CanvasViewportProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(null)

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
          })
        : { scale: 1, displayWidth: canvasWidth, displayHeight: canvasHeight },
    [canvasHeight, canvasWidth, padding, viewport]
  )

  return createElement(
    "div",
    {
      ref: viewportRef,
      className: cn("relative h-full min-h-0 w-full overflow-auto bg-slate-100", className),
      style: { padding },
    },
    createElement(
      "div",
      { className: "flex min-h-full min-w-full items-center justify-center" },
      createElement(
        "div",
        { className: "relative shrink-0", style: { width: fit.displayWidth, height: fit.displayHeight } },
        createElement(
          "div",
          {
            className: "absolute left-0 top-0",
            style: {
              width: canvasWidth,
              height: canvasHeight,
              transform: `scale(${fit.scale})`,
              transformOrigin: "top left",
            },
          },
          children
        )
      )
    )
  )
}
