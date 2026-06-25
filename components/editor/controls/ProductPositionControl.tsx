"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { ImageIcon } from "lucide-react"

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
          "relative h-24 w-full cursor-crosshair rounded-lg border bg-[linear-gradient(90deg,rgba(45,51,64,0.06)_1px,transparent_1px),linear-gradient(180deg,rgba(45,51,64,0.06)_1px,transparent_1px)] bg-[size:25%_25%]",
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
        <div className="absolute inset-2 rounded-md border border-dashed border-[#00AEEF]/35" aria-hidden="true" />
        <span
          data-testid="product-position-dot"
          data-product-position-dot="true"
          className={cn(
            "pointer-events-none absolute z-20 size-5 cursor-grab rounded-full border-2 border-white bg-[#00AEEF] shadow-md transition-shadow",
            dragging && "cursor-grabbing shadow-xl"
          )}
          style={{
            left: `${dotLeft}%`,
            top: `${dotTop}%`,
            transform: "translate(-50%, -50%)",
          }}
        />
      </div>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] text-muted-foreground">
          Moves product images inside cards. Price and badges stay fixed.
        </p>
        <Button type="button" size="sm" variant="outline" className="h-7 shrink-0 px-2 text-[11px]" onClick={resetPosition}>
          Reset product position
        </Button>
      </div>
    </div>
  )
}
