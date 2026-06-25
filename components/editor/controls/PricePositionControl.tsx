"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react"
import { Tag } from "lucide-react"

import { clampPriceBlockPosition } from "@/lib/discount"
import type { PricingSettings } from "@/lib/types"
import { cn } from "@/lib/utils"

type PriceBlockPosition = PricingSettings["price_block_position"]

interface PricePositionControlProps {
  value?: Partial<PriceBlockPosition> | null
  onChange: (value: PriceBlockPosition) => void
}

export function PricePositionControl({ value, onChange }: PricePositionControlProps) {
  const padRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number | null>(null)
  const latestPositionRef = useRef<PriceBlockPosition>({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const externalPosition = useMemo(() => clampPriceBlockPosition(value), [value])
  const [visualPosition, setVisualPosition] = useState<PriceBlockPosition>(externalPosition)
  const position = visualPosition

  useEffect(() => {
    setVisualPosition(externalPosition)
    latestPositionRef.current = externalPosition
  }, [externalPosition])

  useEffect(() => () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
  }, [])

  const commitPosition = useCallback(
    (next: PriceBlockPosition, immediate = false) => {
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
    (nextValue: Partial<PriceBlockPosition>, immediate = true) => {
      const next = clampPriceBlockPosition(nextValue)
      setVisualPosition(next)
      commitPosition(next, immediate)
    },
    [commitPosition]
  )

  const updateFromPointer = useCallback(
    (event: Pick<PointerEvent<HTMLDivElement>, "clientX" | "clientY">, immediate = false) => {
      const rect = padRef.current?.getBoundingClientRect()
      if (!rect?.width || !rect.height) return

      setPosition({
        x: ((event.clientX - rect.left) / rect.width) * 100,
        y: ((event.clientY - rect.top) / rect.height) * 100,
      }, immediate)
    },
    [setPosition]
  )

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2 text-sm font-medium">
        <span className="inline-flex items-center gap-1.5">
          <Tag data-testid="price-position-icon" className="size-4 text-[#ED1648]" aria-hidden />
          Price position
        </span>
        <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
          {position.x}%, {position.y}%
        </span>
      </div>
      <div
        ref={padRef}
        data-testid="price-position-pad"
        role="slider"
        aria-label="Price block position"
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
          setDragging(true)
          event.currentTarget.setPointerCapture?.(event.pointerId)
          if (!(event.target instanceof HTMLElement && event.target.closest("[data-price-position-dot]"))) {
            updateFromPointer(event, true)
          }
        }}
        onPointerMove={(event) => {
          if (dragging) updateFromPointer(event)
        }}
        onPointerUp={(event) => {
          setDragging(false)
          event.currentTarget.releasePointerCapture?.(event.pointerId)
          updateFromPointer(event, true)
        }}
        onPointerCancel={() => setDragging(false)}
      >
        <div className="absolute inset-2 rounded-md border border-dashed border-[#ED1648]/35" aria-hidden="true" />
        <span
          data-testid="price-position-dot"
          data-price-position-dot="true"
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
      <p className="text-[11px] text-muted-foreground">
        Moves sale price and MRP together. Offer badge stays fixed.
      </p>
    </div>
  )
}
