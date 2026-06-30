"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react"
import { RotateCcw, Tag } from "lucide-react"

import { Button } from "@/components/ui/button"
import { clampPriceBlockPosition } from "@/lib/discount"
import type { PricingSettings } from "@/lib/types"
import { cn } from "@/lib/utils"

type PriceBlockPosition = NonNullable<PricingSettings["price_block_position"]>

const DEFAULT_VISUAL_PRICE_BLOCK_POSITION: PriceBlockPosition = { x: 8, y: 24 }

interface PricePositionControlProps {
  value?: Partial<PriceBlockPosition> | null
  onChange: (value: PriceBlockPosition) => void
  onReset?: () => void
}

export function PricePositionControl({ value, onChange, onReset }: PricePositionControlProps) {
  const padRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number | null>(null)
  const latestPositionRef = useRef<PriceBlockPosition>(DEFAULT_VISUAL_PRICE_BLOCK_POSITION)
  const draggingRef = useRef(false)
  const [dragging, setDragging] = useState(false)
  const externalPosition = useMemo(
    () => (value == null ? DEFAULT_VISUAL_PRICE_BLOCK_POSITION : clampPriceBlockPosition(value)),
    [value]
  )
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

  const resetPosition = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    draggingRef.current = false
    latestPositionRef.current = DEFAULT_VISUAL_PRICE_BLOCK_POSITION
    setDragging(false)
    setVisualPosition(DEFAULT_VISUAL_PRICE_BLOCK_POSITION)
    if (onReset) {
      onReset()
      return
    }
    onChange(DEFAULT_VISUAL_PRICE_BLOCK_POSITION)
  }, [onChange, onReset])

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
          <Tag data-testid="price-position-icon" className="size-4 text-[#F59E0B]" aria-hidden />
          Price position
        </span>
        <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
          {position.x}%, {position.y}%
        </span>
      </div>
      {/* Pad on the left, concise helper beside it (frees vertical space). */}
      <div className="flex items-start gap-3 pl-0.5">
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
          // Compact product-card replica (not a wide rectangle) so it reads as the
          // card and takes little space. Same square size as the product pad.
          // No overflow-hidden so the dot is never clipped at the edges.
          "relative h-24 w-24 shrink-0 cursor-crosshair rounded-md border bg-white shadow-inner dark:bg-zinc-900",
          dragging && "cursor-grabbing"
        )}
        style={{ touchAction: "none" }}
        onPointerDown={(event) => {
          draggingRef.current = true
          setDragging(true)
          event.currentTarget.setPointerCapture?.(event.pointerId)
          if (!(event.target instanceof HTMLElement && event.target.closest("[data-price-position-dot]"))) {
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
        {/* Product-card silhouette: image area + a price chip + name strip, so the
            drag target maps to a real card. Yellow accents give clear contrast. */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-1.5 top-1.5 bottom-4 rounded border border-dashed border-[#F59E0B]/40 bg-[#F59E0B]/5" />
        <span aria-hidden="true" className="pointer-events-none absolute left-1.5 top-1.5 h-2.5 w-5 rounded-[3px] border border-[#F59E0B]/50 bg-[#F59E0B]/20" />
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-2 bottom-1.5 h-1.5 rounded bg-slate-200 dark:bg-zinc-700" />
        <span
          data-testid="price-position-dot"
          data-price-position-dot="true"
          className={cn(
            "absolute z-20 size-4 cursor-grab rounded-full border-2 border-white bg-[#F59E0B] shadow-md transition-shadow",
            dragging && "cursor-grabbing shadow-xl"
          )}
          style={{
            left: `${position.x}%`,
            top: `${position.y}%`,
            transform: "translate(-50%, -50%)",
          }}
        />
      </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2 self-center">
          <p className="text-[11px] leading-snug text-muted-foreground">
            Moves sale price + MRP together. Offer badge stays fixed.
          </p>
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            className="rounded-full"
            aria-label="Reset price position"
            onClick={resetPosition}
          >
            <RotateCcw className="size-3.5" aria-hidden />
          </Button>
        </div>
      </div>
    </div>
  )
}
