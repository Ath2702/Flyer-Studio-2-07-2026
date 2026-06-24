"use client"

import { useEffect, useRef, useState } from "react"

import { Input } from "@/components/ui/input"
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

const COLOR_FIELD_COMMIT_DEBOUNCE_MS = 120

export function ColorField({ label, value, onChange, onPreview, className, description, disabled = false }: ColorFieldProps) {
  const smooth = Boolean(onPreview)
  const [draft, setDraft] = useState(value)
  const rafRef = useRef<number | null>(null)
  const debounceRef = useRef<number | null>(null)
  const latestRef = useRef(value)
  const committedRef = useRef(value)
  const interactingRef = useRef(false)

  // Keep the local draft in sync with the external value, but never yank it mid-drag.
  useEffect(() => {
    if (!interactingRef.current) {
      setDraft(value)
      latestRef.current = value
      committedRef.current = value
    }
  }, [value])

  useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current)
    },
    []
  )

  // Coalesce continuous swatch drag to one preview per animation frame.
  function schedulePreview(next: string) {
    if (disabled) return
    latestRef.current = next
    if (!onPreview) return
    if (rafRef.current !== null) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null
      onPreview(latestRef.current)
    })
  }

  function clearDebouncedCommit() {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current)
      debounceRef.current = null
    }
  }

  function commit(next: string) {
    if (disabled) return
    clearDebouncedCommit()
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    interactingRef.current = false
    latestRef.current = next
    if (committedRef.current !== next) {
      committedRef.current = next
      onChange(next)
    }
  }

  function scheduleDebouncedCommit(next: string) {
    if (disabled) return
    clearDebouncedCommit()
    debounceRef.current = window.setTimeout(() => commit(next), COLOR_FIELD_COMMIT_DEBOUNCE_MS)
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
          onChange={(event) => {
            if (disabled) return
            const next = event.target.value
            if (!smooth) {
              onChange(next)
              return
            }
            interactingRef.current = true
            setDraft(next)
            schedulePreview(next)
            scheduleDebouncedCommit(next)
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
