"use client"

import { useEffect, useRef, useState } from "react"

import { Input } from "@/components/ui/input"
import { useRafColorPreview } from "@/components/editor/controls/useRafColorPreview"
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

export function ColorField({ label, value, onChange, onPreview, className, description, disabled = false }: ColorFieldProps) {
  const smooth = Boolean(onPreview)
  const [draft, setDraft] = useState(value)
  const latestRef = useRef(value)
  const committedRef = useRef(value)
  const interactingRef = useRef(false)
  const { schedulePreview, cancelPreview } = useRafColorPreview(onPreview, disabled)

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

  const fieldValue = smooth ? draft : value

  return (
    <label className={cn("grid gap-2 text-sm font-medium", disabled && "opacity-60", className)}>
      <span>
        <span>{label}</span>
        {description ? <span className="mt-0.5 block text-xs font-normal leading-5 text-muted-foreground">{description}</span> : null}
      </span>
      <span className="grid grid-cols-[36px_minmax(0,1fr)] gap-2">
        <input
          aria-label={`${label} swatch`}
          className="h-8 w-9 cursor-pointer rounded-lg border bg-transparent p-1"
          type="color"
          value={fieldValue}
          disabled={disabled}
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
        <Input
          aria-label={`${label} hex`}
          value={fieldValue}
          disabled={disabled}
          onChange={(event) => {
            if (disabled) return
            const next = event.target.value
            if (!smooth) {
              onChange(next)
              return
            }

            setDraft(next)
            commit(next)
          }}
          className="font-mono text-xs uppercase"
        />
      </span>
    </label>
  )
}
