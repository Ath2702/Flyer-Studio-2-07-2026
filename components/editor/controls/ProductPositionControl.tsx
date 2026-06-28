"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { ImageIcon, RotateCcw } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DEFAULT_PRODUCT_IMAGE_POSITION,
  PRODUCT_IMAGE_POSITION_MAX,
  PRODUCT_IMAGE_POSITION_MIN,
  clampProductImagePosition,
  type ProductImagePosition,
} from "@/lib/product-image-position"
import { cn } from "@/lib/utils"

interface ProductPositionControlProps {
  value?: Partial<ProductImagePosition> | null
  onChange: (value: ProductImagePosition) => void
}

export function ProductPositionControl({ value, onChange }: ProductPositionControlProps) {
  const padRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number | null>(null)
  const latestPositionRef = useRef<ProductImagePosition>(DEFAULT_PRODUCT_IMAGE_POSITION)
  const draggingRef = useRef(false)
  const [dragging, setDragging] = useState(false)
  const externalPosition = useMemo(() => clampProductImagePosition(value), [value])
  const [visualPosition, setVisualPosition] = useState<ProductImagePosition>(externalPosition)
  const position = visualPosition

  useEffect(() => {
    if (draggingRef.current) return
    setVisualPosition(externalPosition)
    latestPositionRef.current = externalPosition
  }, [externalPosition])

  useEffect(() => () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
  }, [])

  const commitPosition = useCallback(
    (next: ProductImagePosition, immediate = false) => {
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
    (nextValue: Partial<ProductImagePosition>, immediate = true) => {
      const next = clampProductImagePosition(nextValue)
      setVisualPosition(next)
      commitPosition(next, immediate)
    },
    [commitPosition]
  )

  const resetPosition = useCallback(() => {
    draggingRef.current = false
    setDragging(false)
    setPosition(DEFAULT_PRODUCT_IMAGE_POSITION, true)
  }, [setPosition])

  const updateFromPointer = useCallback(
    (event: Pick<PointerEvent<HTMLDivElement>, "clientX" | "clientY">, immediate = false) => {
      const rect = padRef.current?.getBoundingClientRect()
      if (!rect?.width || !rect.height) return

      const xRatio = (event.clientX - rect.left) / rect.width
      const yRatio = (event.clientY - rect.top) / rect.height
      setPosition({
        x: PRODUCT_IMAGE_POSITION_MIN + xRatio * (PRODUCT_IMAGE_POSITION_MAX - PRODUCT_IMAGE_POSITION_MIN),
        y: PRODUCT_IMAGE_POSITION_MIN + yRatio * (PRODUCT_IMAGE_POSITION_MAX - PRODUCT_IMAGE_POSITION_MIN),
      }, immediate)
    },
    [setPosition]
  )

  const endPointerDrag = useCallback(
    (event: PointerEvent<HTMLDivElement>, updateFromEvent: boolean) => {
      if (!draggingRef.current) return

      draggingRef.current = false
      setDragging(false)
      event.currentTarget.releasePointerCapture?.(event.pointerId)
      if (updateFromEvent) {
        updateFromPointer(event, true)
        return
      }

      commitPosition(latestPositionRef.current, true)
    },
    [commitPosition, updateFromPointer]
  )

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const step = event.shiftKey ? 5 : 1
      const next = { ...latestPositionRef.current }

      if (event.key === "ArrowLeft") next.x -= step
      else if (event.key === "ArrowRight") next.x += step
      else if (event.key === "ArrowUp") next.y -= step
      else if (event.key === "ArrowDown") next.y += step
      else if (event.key === "Home") {
        event.preventDefault()
        resetPosition()
        return
      } else {
        return
      }

      event.preventDefault()
      setPosition(next, true)
    },
    [resetPosition, setPosition]
  )

  const dotLeft = ((position.x - PRODUCT_IMAGE_POSITION_MIN) / (PRODUCT_IMAGE_POSITION_MAX - PRODUCT_IMAGE_POSITION_MIN)) * 100
  const dotTop = ((position.y - PRODUCT_IMAGE_POSITION_MIN) / (PRODUCT_IMAGE_POSITION_MAX - PRODUCT_IMAGE_POSITION_MIN)) * 100

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2 text-sm font-medium">
        <span className="inline-flex items-center gap-1.5">
          <ImageIcon data-testid="product-position-icon" className="size-4 text-[#00AEEF]" aria-hidden />
          Product image position
        </span>
        <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
          {position.x}%, {position.y}%
        </span>
      </div>
      {/* Pad on the left, concise helper + reset beside it (frees vertical space). */}
      <div className="flex items-start gap-3 pl-0.5">
      <div
        ref={padRef}
        data-testid="product-position-pad"
        role="slider"
        aria-label="Product image position"
        aria-valuemin={PRODUCT_IMAGE_POSITION_MIN}
        aria-valuemax={PRODUCT_IMAGE_POSITION_MAX}
        aria-valuenow={position.x}
        aria-valuetext={`${position.x} percent right, ${position.y} percent down`}
        tabIndex={0}
        className={cn(
          // Compact product-card replica (not a wide rectangle): dragging the dot
          // maps directly to where the image sits inside the card. Small footprint.
          // No overflow-hidden so the dot is never clipped at the edges.
          "relative h-24 w-24 shrink-0 cursor-crosshair rounded-md border bg-white shadow-inner dark:bg-zinc-900",
          dragging && "cursor-grabbing"
        )}
        style={{ touchAction: "none" }}
        onPointerDown={(event) => {
          draggingRef.current = true
          setDragging(true)
          event.currentTarget.setPointerCapture?.(event.pointerId)
          updateFromPointer(event, true)
        }}
        onPointerMove={(event) => {
          if (draggingRef.current) updateFromPointer(event)
        }}
        onPointerUp={(event) => {
          endPointerDrag(event, true)
        }}
        onPointerCancel={(event) => {
          endPointerDrag(event, false)
        }}
        onKeyDown={handleKeyDown}
      >
        {/* Product-card silhouette: image area + name strip, so the drag maps to a
            real card and moving the dot up/down moves the image up/down. */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-1.5 top-1.5 bottom-4 rounded border border-dashed border-[#00AEEF]/35 bg-[#00AEEF]/5" />
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-2 bottom-1.5 h-1.5 rounded bg-slate-200 dark:bg-zinc-700" />
        <span
          data-testid="product-position-dot"
          data-product-position-dot="true"
          className={cn(
            "pointer-events-none absolute z-20 size-4 cursor-grab rounded-full border-2 border-white bg-[#00AEEF] shadow-md transition-shadow",
            dragging && "cursor-grabbing shadow-xl"
          )}
          style={{
            left: `${dotLeft}%`,
            top: `${dotTop}%`,
            transform: "translate(-50%, -50%)",
          }}
        />
      </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2 self-center">
          <p className="text-[11px] leading-snug text-muted-foreground">
            Move the product image inside the card.
          </p>
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            className="rounded-full"
            aria-label="Reset product image position"
            onClick={resetPosition}
          >
            <RotateCcw className="size-3.5" aria-hidden />
          </Button>
        </div>
      </div>
    </div>
  )
}
