"use client"

import { X } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"

// Custom cross-device color picker. Replaces Chrome's native EyeDropper API
// (which is 200px+, unstyleable, and unavailable on iOS/Firefox) with a small,
// styled magnifier that follows pointer or touch. Samples pixels from the hero
// image loaded into an offscreen canvas — no html-to-image, no CORS surprises
// beyond the hero itself.

interface ImageColorPickerProps {
  imageUrl: string
  open: boolean
  onPick: (hex: string) => void
  onClose: () => void
}

const MAG_DISPLAY_PX = 96 // rendered magnifier diameter
const MAG_ZOOM = 8 // 1 source px → MAG_ZOOM screen px
const MAG_OFFSET_Y = 18 // gap between pointer and magnifier

function toHex(n: number) {
  return n.toString(16).padStart(2, "0")
}
function rgbToHex(r: number, g: number, b: number) {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase()
}

export function ImageColorPicker({ imageUrl, open, onPick, onClose }: ImageColorPickerProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const magCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pointer, setPointer] = useState<{ x: number; y: number; hex: string } | null>(null)

  // Load hero image into offscreen canvas whenever the modal opens.
  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoading(true)
    setError(null)
    setPointer(null)

    const img = new window.Image()
    img.crossOrigin = "anonymous"
    img.onload = () => {
      if (cancelled) return
      const canvas = document.createElement("canvas")
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext("2d", { willReadFrequently: true })
      if (!ctx) {
        setError("Your browser does not support the color picker.")
        setLoading(false)
        return
      }
      ctx.drawImage(img, 0, 0)
      try {
        ctx.getImageData(0, 0, 1, 1)
      } catch {
        setError("Hero image blocks color sampling. Re-upload it and try again.")
        setLoading(false)
        return
      }
      sourceCanvasRef.current = canvas
      setLoading(false)
    }
    img.onerror = () => {
      if (cancelled) return
      setError("Could not load the hero image.")
      setLoading(false)
    }
    img.src = imageUrl

    return () => {
      cancelled = true
    }
  }, [open, imageUrl])

  // Convert client (x, y) to a sampled hex + source pixel coords for the magnifier.
  const sampleAt = useCallback((clientX: number, clientY: number) => {
    const displayEl = imgRef.current
    const source = sourceCanvasRef.current
    if (!displayEl || !source) return null

    const rect = displayEl.getBoundingClientRect()
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom ||
      rect.width === 0 ||
      rect.height === 0
    ) return null

    const relX = (clientX - rect.left) / rect.width
    const relY = (clientY - rect.top) / rect.height
    const sx = Math.min(source.width - 1, Math.max(0, Math.floor(relX * source.width)))
    const sy = Math.min(source.height - 1, Math.max(0, Math.floor(relY * source.height)))
    const ctx = source.getContext("2d")!
    const data = ctx.getImageData(sx, sy, 1, 1).data
    return { hex: rgbToHex(data[0], data[1], data[2]), sx, sy }
  }, [])

  // Redraw the magnifier canvas whenever the pointer moves.
  useEffect(() => {
    if (!pointer || !sourceCanvasRef.current || !magCanvasRef.current) return
    const source = sourceCanvasRef.current
    const mag = magCanvasRef.current
    const ctx = mag.getContext("2d")
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    if (mag.width !== MAG_DISPLAY_PX * dpr) {
      mag.width = MAG_DISPLAY_PX * dpr
      mag.height = MAG_DISPLAY_PX * dpr
    }

    const displayEl = imgRef.current
    if (!displayEl) return
    const rect = displayEl.getBoundingClientRect()
    const relX = (pointer.x - rect.left) / rect.width
    const relY = (pointer.y - rect.top) / rect.height
    const centerX = relX * source.width
    const centerY = relY * source.height
    const srcPx = MAG_DISPLAY_PX / MAG_ZOOM

    ctx.imageSmoothingEnabled = false
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, MAG_DISPLAY_PX, MAG_DISPLAY_PX)
    ctx.drawImage(
      source,
      centerX - srcPx / 2,
      centerY - srcPx / 2,
      srcPx,
      srcPx,
      0,
      0,
      MAG_DISPLAY_PX,
      MAG_DISPLAY_PX,
    )
    // Center crosshair box (highlights the exact pixel being sampled).
    ctx.strokeStyle = "rgba(0,0,0,0.9)"
    ctx.lineWidth = 1
    const boxSize = MAG_ZOOM
    ctx.strokeRect(
      (MAG_DISPLAY_PX - boxSize) / 2 - 0.5,
      (MAG_DISPLAY_PX - boxSize) / 2 - 0.5,
      boxSize + 1,
      boxSize + 1,
    )
    ctx.strokeStyle = "rgba(255,255,255,0.9)"
    ctx.strokeRect(
      (MAG_DISPLAY_PX - boxSize) / 2,
      (MAG_DISPLAY_PX - boxSize) / 2,
      boxSize,
      boxSize,
    )
  }, [pointer])

  // Escape to close.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  function extractClientPoint(e: React.MouseEvent | React.TouchEvent, prefer: "touches" | "changedTouches" = "touches") {
    if ("touches" in e) {
      const list = prefer === "changedTouches" ? e.changedTouches : e.touches
      const t = list[0]
      if (!t) return null
      return { x: t.clientX, y: t.clientY }
    }
    return { x: e.clientX, y: e.clientY }
  }

  function updatePointer(e: React.MouseEvent | React.TouchEvent) {
    const point = extractClientPoint(e)
    if (!point) return
    const sample = sampleAt(point.x, point.y)
    if (!sample) {
      setPointer(null)
      return
    }
    setPointer({ x: point.x, y: point.y, hex: sample.hex })
  }

  function handleCommit(e: React.MouseEvent | React.TouchEvent) {
    const point = extractClientPoint(e, "changedTouches")
    if (!point) return
    const sample = sampleAt(point.x, point.y)
    if (!sample) return
    onPick(sample.hex)
    onClose()
  }

  if (!open) return null

  const magVisible = Boolean(pointer && !loading && !error)
  const magTop = pointer ? pointer.y - MAG_DISPLAY_PX - MAG_OFFSET_Y : 0
  // If the magnifier would go off the top of the screen, flip it below the pointer.
  const magFlipped = pointer ? pointer.y - MAG_DISPLAY_PX - MAG_OFFSET_Y < 8 : false
  const magFinalTop = magFlipped && pointer ? pointer.y + MAG_OFFSET_Y : magTop

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Pick a color from the hero image"
      className="fixed inset-0 z-[200] flex flex-col bg-black/90 backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">Pick a color from the hero</div>
          <div className="text-xs opacity-70">
            {loading ? "Loading image…" : error ? "Unable to sample" : "Move over the image, tap to pick"}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {pointer && !error && (
            <div className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 font-mono text-xs">
              <span
                className="inline-block size-4 rounded-full border border-white/40"
                style={{ backgroundColor: pointer.hex }}
              />
              {pointer.hex}
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
            aria-label="Close color picker"
          >
            <X className="size-5" />
          </button>
        </div>
      </div>

      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden p-4"
        onMouseMove={updatePointer}
        onMouseLeave={() => setPointer(null)}
        onMouseUp={handleCommit}
        onTouchStart={updatePointer}
        onTouchMove={updatePointer}
        onTouchEnd={handleCommit}
        style={{ touchAction: "none", cursor: "crosshair" }}
      >
        {loading && <div className="text-sm text-white/70">Loading image…</div>}
        {error && (
          <div className="max-w-sm rounded-md bg-red-600/90 px-4 py-3 text-center text-sm text-white">
            {error}
          </div>
        )}
        {!loading && !error && (
          <img
            ref={imgRef}
            src={imageUrl}
            alt=""
            draggable={false}
            crossOrigin="anonymous"
            className="pointer-events-none max-h-full max-w-full select-none rounded-md shadow-2xl"
          />
        )}

        {magVisible && pointer && (
          <div
            className="pointer-events-none absolute overflow-hidden rounded-full border-2 border-white shadow-2xl"
            style={{
              width: MAG_DISPLAY_PX,
              height: MAG_DISPLAY_PX,
              left: pointer.x - MAG_DISPLAY_PX / 2,
              top: magFinalTop,
              backgroundColor: pointer.hex,
            }}
          >
            <canvas
              ref={magCanvasRef}
              style={{ width: MAG_DISPLAY_PX, height: MAG_DISPLAY_PX, display: "block" }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
