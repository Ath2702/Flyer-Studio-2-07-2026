"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react"

import { cn } from "@/lib/utils"

export type LogoPositionValue = {
  x: number
  y: number
}

export type LegacyLogoPosition = "top-left" | "top-center" | "top-right"

function clampPercent(value: unknown, fallback = 0) {
  const numeric = typeof value === "number" && Number.isFinite(value) ? value : fallback
  return Math.max(0, Math.min(100, Math.round(numeric)))
}

export function clampLogoPosition(value?: Partial<LogoPositionValue> | null): LogoPositionValue {
  return {
    x: clampPercent(value?.x, 0),
    y: clampPercent(value?.y, 0),
  }
}

export function legacyLogoPositionToXY(position?: LegacyLogoPosition | null): LogoPositionValue {
  if (position === "top-center") return { x: 50, y: 0 }
  if (position === "top-right") return { x: 100, y: 0 }
  return { x: 0, y: 0 }
}

export function nearestLegacyLogoPosition(position: LogoPositionValue): LegacyLogoPosition {
  if (position.x >= 67) return "top-right"
  if (position.x >= 34) return "top-center"
  return "top-left"
}

interface LogoPositionControlProps {
  value?: Partial<LogoPositionValue> | null
  fallbackPosition?: LegacyLogoPosition | null
  onChange: (value: LogoPositionValue) => void
}

export function LogoPositionControl({ value, fallbackPosition, onChange }: LogoPositionControlProps) {
  const padRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number | null>(null)
  const latestPositionRef = useRef<LogoPositionValue>({ x: 0, y: 0 })
  const draggingRef = useRef(false)
  const [dragging, setDragging] = useState(false)
  const externalPosition = useMemo(
    () => clampLogoPosition(value ?? legacyLogoPositionToXY(fallbackPosition)),
    [fallbackPosition, value]
  )
  const [visualPosition, setVisualPosition] = useState<LogoPositionValue>(externalPosition)
  const position = visualPosition

  useEffect(() => {
    setVisualPosition(externalPosition)
    latestPositionRef.current = externalPosition
  }, [externalPosition])

  useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    },
    []
  )

  const commitPosition = useCallback(
    (next: LogoPositionValue, immediate = false) => {
      latestPositionRef.current = next

      if (immediate) {
        if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
        rafRef.current = null
        onChange(next)
        return
      }

      if (rafRef.current !== null) return
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null
        onChange(latestPositionRef.current)
      })
    },
    [onChange]
  )

  const setPosition = useCallback(
    (nextValue: Partial<LogoPositionValue>, immediate = true) => {
      const next = clampLogoPosition(nextValue)
      setVisualPosition(next)
      commitPosition(next, immediate)
    },
    [commitPosition]
  )

  const updateFromPointer = useCallback(
    (event: Pick<PointerEvent<HTMLDivElement>, "clientX" | "clientY">, immediate = false) => {
      const rect = padRef.current?.getBoundingClientRect()
      if (!rect?.width || !rect.height) return

      setPosition(
        {
          x: ((event.clientX - rect.left) / rect.width) * 100,
          y: ((event.clientY - rect.top) / rect.height) * 100,
        },
        immediate
      )
    },
    [setPosition]
  )

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2 text-sm font-medium">
        <span>Logo position</span>
        <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
          {position.x}%, {position.y}%
        </span>
      </div>
      <div
        ref={padRef}
        data-testid="logo-position-pad"
        role="slider"
        aria-label="Logo position"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={position.x}
        aria-valuetext={`${position.x} percent across, ${position.y} percent down`}
        tabIndex={0}
        className={cn(
          "relative h-24 w-full cursor-crosshair rounded-lg border bg-[linear-gradient(90deg,rgba(45,51,64,0.06)_1px,transparent_1px),linear-gradient(180deg,rgba(45,51,64,0.06)_1px,transparent_1px)] bg-[size:25%_25%]",
          dragging && "cursor-grabbing"
        )}
        style={{ touchAction: "none" }}
        onPointerDown={(event) => {
          draggingRef.current = true
          setDragging(true)
          event.currentTarget.setPointerCapture?.(event.pointerId)
          if (!(event.target instanceof HTMLElement && event.target.closest("[data-logo-position-dot]"))) {
            updateFromPointer(event, true)
          }
        }}
        onPointerMove={(event) => {
          if (draggingRef.current) updateFromPointer(event)
        }}
        onPointerUp={(event) => {
          draggingRef.current = false
          setDragging(false)
          event.currentTarget.releasePointerCapture?.(event.pointerId)
          updateFromPointer(event, true)
        }}
        onPointerCancel={() => {
          draggingRef.current = false
          setDragging(false)
        }}
      >
        <div className="absolute inset-2 rounded-md border border-dashed border-[#ED1648]/35" aria-hidden="true" />
        <span
          data-testid="logo-position-dot"
          data-logo-position-dot="true"
          className={cn(
            "absolute z-20 size-5 cursor-grab rounded-full border-2 border-white bg-[#ED1648] shadow-md transition-shadow",
            dragging && "cursor-grabbing shadow-xl"
          )}
          style={{
            left: `${position.x}%`,
            top: `${position.y}%`,
            transform: "translate(-50%, -50%)",
          }}
        />
      </div>
      <p className="text-[11px] text-muted-foreground">Moves your store logo on the flyer hero.</p>
    </div>
  )
}
