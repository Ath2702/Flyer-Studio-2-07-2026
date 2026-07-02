"use client"

import { useEffect, useRef, useState } from "react"
import { Pipette, Image as ImageIcon } from "lucide-react"
import { HexColorPicker } from "react-colorful"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useRafColorPreview } from "@/components/editor/controls/useRafColorPreview"
import { useHeroImageUrl } from "@/components/editor/controls/HeroImagePickerContext"
import { ImageColorPicker } from "@/components/editor/controls/ImageColorPicker"
import { cn } from "@/lib/utils"

interface ColorFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  // Optional live-preview channel. When provided, dragging the swatch streams
  // rAF-coalesced previews through onPreview (which should NOT push undo history,
  // e.g. updateZonesPreview) and onChange commits once on release. Without it the
  // field stays simple and commits synchronously on every change.
  onPreview?: (value: string) => void
  className?: string
  description?: string
  disabled?: boolean
}

function normalizeHex(value: string): string {
  const trimmed = (value ?? "").trim().replace(/^#/, "")
  if (/^[0-9a-fA-F]{3}$/.test(trimmed)) {
    return `#${trimmed.split("").map((c) => c + c).join("").toLowerCase()}`
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed.toLowerCase()}`
  return value
}

type NativeEyeDropper = {
  open: () => Promise<{ sRGBHex: string }>
}

type NativeEyeDropperConstructor = new () => NativeEyeDropper

function getNativeEyeDropper(): NativeEyeDropperConstructor | null {
  if (typeof window === "undefined") return null
  return (window as Window & { EyeDropper?: NativeEyeDropperConstructor }).EyeDropper ?? null
}

export function ColorField({ label, value, onChange, onPreview, className, description, disabled = false }: ColorFieldProps) {
  const smooth = Boolean(onPreview)
  const [draft, setDraft] = useState(value)
  const latestRef = useRef(value)
  const committedRef = useRef(value)
  const interactingRef = useRef(false)
  const [open, setOpen] = useState(false)
  const [imagePickerOpen, setImagePickerOpen] = useState(false)
  const { schedulePreview, cancelPreview } = useRafColorPreview(onPreview, disabled)
  const EyeDropper = getNativeEyeDropper()
  const heroImageUrl = useHeroImageUrl()

  // Keep the local draft in sync with the external value, but never yank it mid-drag.
  useEffect(() => {
    if (!interactingRef.current) {
      setDraft(value)
      latestRef.current = value
      committedRef.current = value
    }
  }, [value])

  function commit(next: string) {
    if (disabled) return
    cancelPreview()
    interactingRef.current = false
    latestRef.current = next
    if (committedRef.current !== next) {
      committedRef.current = next
      onChange(next)
    }
  }

  function handlePickerChange(next: string) {
    if (disabled) return
    const normalized = normalizeHex(next)
    interactingRef.current = true
    setDraft(normalized)
    latestRef.current = normalized
    if (smooth) {
      schedulePreview(normalized)
    } else {
      commit(normalized)
    }
  }

  function handlePopoverChange(nextOpen: boolean) {
    setOpen(nextOpen)
    if (!nextOpen && smooth) commit(latestRef.current)
  }

  function handleHexInputChange(raw: string) {
    if (disabled) return
    setDraft(raw)
    const trimmed = raw.trim()
    if (/^#?[0-9a-fA-F]{6}$/.test(trimmed) || /^#?[0-9a-fA-F]{3}$/.test(trimmed)) {
      const normalized = normalizeHex(trimmed)
      latestRef.current = normalized
      if (smooth) {
        schedulePreview(normalized)
      } else {
        commit(normalized)
      }
    }
  }

  function handleHexInputBlur() {
    if (disabled) return
    if (smooth) commit(latestRef.current)
    if (!/^#[0-9a-fA-F]{6}$/.test(draft)) setDraft(value)
  }

  async function handleScreenPick() {
    if (disabled || !EyeDropper) return
    try {
      const result = await new EyeDropper().open()
      const next = normalizeHex(result.sRGBHex).toUpperCase()
      if (!/^#[0-9A-F]{6}$/.test(next)) return
      setDraft(next)
      latestRef.current = next
      commit(next)
      setOpen(false)
    } catch {
      // Browser eyedropper rejects when the user cancels.
    }
  }

  function openImagePicker() {
    if (disabled || !heroImageUrl) return
    setImagePickerOpen(true)
    setOpen(false)
  }

  function handleImagePickerPick(next: string) {
    const normalized = normalizeHex(next).toUpperCase()
    if (!/^#[0-9A-F]{6}$/.test(normalized)) return
    setDraft(normalized)
    latestRef.current = normalized
    commit(normalized)
  }

  const fieldValue = draft
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(fieldValue) ? fieldValue : value

  return (
    <label className={cn("grid gap-2 text-sm font-medium", disabled && "opacity-60", className)}>
      <span>
        <span>{label}</span>
        {description ? <span className="mt-0.5 block text-xs font-normal leading-5 text-muted-foreground">{description}</span> : null}
      </span>
      <span className="grid grid-cols-[36px_minmax(0,1fr)] gap-2">
        <span className="relative">
          {/* Off-screen native color input — preserves keyboard/screen-reader and
              test compatibility (test helpers fire change events here). It is
              visually hidden + non-tabbable so the Chrome eyedropper magnifier
              never shows up; users interact with the popover swatch below. */}
          <input
            aria-label={`${label} swatch`}
            type="color"
            tabIndex={-1}
            disabled={disabled}
            value={safeColor}
            className="sr-only pointer-events-none"
            onPointerDown={() => {
              if (!disabled && smooth) interactingRef.current = true
            }}
            onInput={(event) => {
              if (disabled) return
              if (!smooth) return
              const next = event.currentTarget.value
              interactingRef.current = true
              setDraft(next)
              latestRef.current = next
              schedulePreview(next)
            }}
            onChange={(event) => {
              if (disabled) return
              const next = event.target.value
              if (!smooth) {
                onChange(next)
                return
              }
              if (event.nativeEvent.type === "input") return
              setDraft(next)
              commit(next)
            }}
            onPointerUp={() => {
              if (!disabled && smooth) commit(latestRef.current)
            }}
            onPointerCancel={() => {
              if (!disabled && smooth) commit(latestRef.current)
            }}
            onBlur={() => {
              if (!disabled && smooth) commit(latestRef.current)
            }}
          />
          <Popover open={open} onOpenChange={handlePopoverChange}>
            <PopoverTrigger
              aria-label={`${label} picker`}
              disabled={disabled}
              data-testid="color-swatch"
              data-touch="true"
              className="block h-8 w-9 cursor-pointer rounded-lg border bg-transparent p-1 disabled:cursor-not-allowed"
              type="button"
              onPointerDown={(event) => event.stopPropagation()}
              onTouchStart={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()}
            >
              <span
                aria-hidden
                className="block h-full w-full rounded-[6px] border border-border"
                style={{ background: safeColor }}
              />
            </PopoverTrigger>
            <PopoverContent className="w-auto p-3" align="start" sideOffset={8} collisionPadding={16}>
              <div className="space-y-2">
                {heroImageUrl ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 w-full justify-start gap-2 text-xs"
                    onClick={openImagePicker}
                  >
                    <ImageIcon className="size-3.5" aria-hidden />
                    Pick from hero image
                  </Button>
                ) : null}
                {EyeDropper ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 w-full justify-start gap-2 text-xs"
                    onClick={handleScreenPick}
                  >
                    <Pipette className="size-3.5" aria-hidden />
                    Pick color from screen
                  </Button>
                ) : null}
                <HexColorPicker
                  color={safeColor}
                  onChange={handlePickerChange}
                  style={{ width: 200, height: 160 }}
                />
                <Input
                  aria-label={`${label} hex inside picker`}
                  value={fieldValue}
                  onChange={(event) => handleHexInputChange(event.target.value)}
                  onBlur={handleHexInputBlur}
                  className="font-mono text-xs uppercase"
                />
              </div>
            </PopoverContent>
          </Popover>
        </span>
        <Input
          aria-label={`${label} hex`}
          value={fieldValue}
          disabled={disabled}
          onChange={(event) => handleHexInputChange(event.target.value)}
          onBlur={handleHexInputBlur}
          className="font-mono text-xs uppercase"
        />
      </span>
      {heroImageUrl ? (
        <ImageColorPicker
          imageUrl={heroImageUrl}
          open={imagePickerOpen}
          onPick={handleImagePickerPick}
          onClose={() => setImagePickerOpen(false)}
        />
      ) : null}
    </label>
  )
}
