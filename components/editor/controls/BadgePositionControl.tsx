"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react"
import { BadgePercent, RotateCcw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { clampOfferBadgeBlockPosition } from "@/lib/discount"
import type { PricingSettings } from "@/lib/types"
import { cn } from "@/lib/utils"

type OfferBadgeBlockPosition = NonNullable<PricingSettings["offer_badge_block_position"]>

const BADGE_PURPLE = "#4B1D83"
const DEFAULT_VISUAL_BADGE_POSITION: OfferBadgeBlockPosition = { x: 92, y: 12 }

interface BadgePositionControlProps {
  value?: Partial<OfferBadgeBlockPosition> | null
  onChange: (value: OfferBadgeBlockPosition) => void
  onReset?: () => void
}

export function BadgePositionControl({ value, onChange, onReset }: BadgePositionControlProps) {
  const padRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number | null>(null)
  const latestPositionRef = useRef<OfferBadgeBlockPosition>(DEFAULT_VISUAL_BADGE_POSITION)
  const draggingRef = useRef(false)
  const [dragging, setDragging] = useState(false)
  const externalPosition = useMemo(
    () => (value == null ? DEFAULT_VISUAL_BADGE_POSITION : clampOfferBadgeBlockPosition(value)),
    [value]
  )
  const [visualPosition, setVisualPosition] = useState<OfferBadgeBlockPosition>(externalPosition)
  const position = visualPosition

  useEffect(() => {
    setVisualPosition(externalPosition)
    latestPositionRef.current = externalPosition
  }, [externalPosition])

  useEffect(() => () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
  }, [])

  const commitPosition = useCallback(
    (next: OfferBadgeBlockPosition, immediate = false) => {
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
    (nextValue: Partial<OfferBadgeBlockPosition>, immediate = true) => {
      const next = clampOfferBadgeBlockPosition(nextValue)
      setVisualPosition(next)
      commitPosition(next, immediate)
    },
    [commitPosition]
  )

  const resetPosition = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    draggingRef.current = false
    latestPositionRef.current = DEFAULT_VISUAL_BADGE_POSITION
    setDragging(false)
    setVisualPosition(DEFAULT_VISUAL_BADGE_POSITION)
    if (onReset) {
      onReset()
      return
    }
    onChange(DEFAULT_VISUAL_BADGE_POSITION)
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
          <BadgePercent data-testid="badge-position-icon" className="size-4 text-[#4B1D83]" aria-hidden />
          Badge position
        </span>
        <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
          {position.x}%, {position.y}%
        </span>
      </div>
      <div className="flex items-start gap-3 pl-0.5">
        <div
          ref={padRef}
          data-testid="badge-position-pad"
          role="slider"
          aria-label="Offer badge position"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={position.x}
          aria-valuetext={`${position.x} percent across, ${position.y} percent down`}
          tabIndex={0}
          className={cn(
            "relative h-24 w-24 shrink-0 cursor-crosshair rounded-md border bg-white shadow-inner dark:bg-zinc-900",
            dragging && "cursor-grabbing"
          )}
          style={{ touchAction: "none" }}
          onPointerDown={(event) => {
            draggingRef.current = true
            setDragging(true)
            event.currentTarget.setPointerCapture?.(event.pointerId)
            if (!(event.target instanceof HTMLElement && event.target.closest("[data-badge-position-dot]"))) {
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
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-1.5 top-1.5 bottom-4 rounded border border-dashed border-[#4B1D83]/40 bg-[#4B1D83]/5" />
          <span aria-hidden="true" className="pointer-events-none absolute right-1.5 top-1.5 size-4 rounded-full border border-[#4B1D83]/50 bg-[#4B1D83]/20" />
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-2 bottom-1.5 h-1.5 rounded bg-slate-200 dark:bg-zinc-700" />
          <span
            data-testid="badge-position-dot"
            data-badge-position-dot="true"
            className={cn(
              "absolute z-20 size-4 cursor-grab rounded-full border-2 border-white bg-[#4B1D83] shadow-md transition-shadow",
              dragging && "cursor-grabbing shadow-xl"
            )}
            style={{
              left: `${position.x}%`,
              top: `${position.y}%`,
              transform: "translate(-50%, -50%)",
              background: BADGE_PURPLE,
            }}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2 self-center">
          <p className="text-[11px] leading-snug text-muted-foreground">
            Moves the offer badge. Price and MRP stay fixed.
          </p>
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            className="rounded-full"
            aria-label="Reset badge position"
            onClick={resetPosition}
          >
            <RotateCcw className="size-3.5" aria-hidden />
          </Button>
        </div>
      </div>
    </div>
  )
}
