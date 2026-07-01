"use client"

import { useEffect, useRef, useState, type KeyboardEvent } from "react"

import { Slider } from "@/components/ui/slider"

interface LabeledSliderProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  suffix?: string
  testId?: string
  deferMs?: number
  disabled?: boolean
  resetValue?: number
  resetTestId?: string
  onReset?: () => void
  onChange: (value: number) => void
  // Optional live-preview channel for buttery dragging. When provided, dragging
  // streams values through onPreview (no undo history) and onChange is called once
  // on release to commit a single clean history entry.
  onPreview?: (value: number) => void
}

function firstValue(value: number | readonly number[]) {
  return Array.isArray(value) ? value[0] ?? 0 : value
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function LabeledSlider({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  testId,
  deferMs = 0,
  disabled = false,
  resetValue = 0,
  resetTestId,
  onReset,
  onChange,
  onPreview,
}: LabeledSliderProps) {
  const [displayValue, setDisplayValue] = useState(value)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const rafRef = useRef<number | null>(null)
  const latestRef = useRef(value)
  const interactingRef = useRef(false)
  // Touch-safety net: on tablets, the Radix slider's `onValueCommitted` event
  // (pointer-up) is unreliable — sometimes it never fires, so the preview flow
  // updates the display but the actual commit + autosave never runs. Users
  // then see their change "revert" on reload because localStorage still has
  // the pre-drag value. This debounce force-commits the pending preview value
  // after 500 ms of stability so the change persists no matter what.
  const commitFallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!interactingRef.current) setDisplayValue(value)
    latestRef.current = value
  }, [value])

  useEffect(() => () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    if (commitFallbackRef.current) clearTimeout(commitFallbackRef.current)
  }, [])

  // Drag path: when an onPreview channel exists, stream rAF-coalesced previews
  // (no history) and defer the committed onChange to onValueCommitted/keyboard.
  function handleChange(nextValue: number) {
    if (disabled) return
    setDisplayValue(nextValue)
    latestRef.current = nextValue

    if (onPreview) {
      interactingRef.current = true
      if (rafRef.current !== null) return
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null
        onPreview(latestRef.current)
      })
      // Touch-safety net: (re)schedule a fallback commit 500 ms after the last
      // preview update. If onValueCommitted fires normally (the desktop path),
      // `commit()` clears this timer before it runs — no double commit.
      if (commitFallbackRef.current) clearTimeout(commitFallbackRef.current)
      commitFallbackRef.current = setTimeout(() => {
        commitFallbackRef.current = null
        if (interactingRef.current) {
          interactingRef.current = false
          onChange(latestRef.current)
        }
      }, 500)
      return
    }

    if (deferMs <= 0) {
      onChange(nextValue)
      return
    }

    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null
      onChange(nextValue)
    }, deferMs)
  }

  function commit(nextValue: number) {
    if (disabled) return
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (commitFallbackRef.current) {
      clearTimeout(commitFallbackRef.current)
      commitFallbackRef.current = null
    }
    interactingRef.current = false
    setDisplayValue(nextValue)
    latestRef.current = nextValue
    onChange(nextValue)
  }

  function handleReset() {
    if (disabled || !onReset) return
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    interactingRef.current = false
    setDisplayValue(resetValue)
    onReset()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return
    const stepValue = step || 1
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault()
      commit(clamp(displayValue + stepValue, min, max))
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault()
      commit(clamp(displayValue - stepValue, min, max))
    } else if (event.key === "Home") {
      event.preventDefault()
      commit(min)
    } else if (event.key === "End") {
      event.preventDefault()
      commit(max)
    }
  }

  const showReset = Boolean(onReset && displayValue !== resetValue)

  return (
    <label className="grid gap-2 text-sm font-medium">
      <span className="flex items-center justify-between gap-3">
        <span>{label}</span>
        <span className="flex items-center gap-1.5">
          <span data-testid={testId ? `${testId}-value` : undefined} className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
            {displayValue}
            {suffix}
          </span>
          {showReset ? (
            <button
              type="button"
              data-testid={resetTestId}
              onClick={handleReset}
              className="h-5 rounded-md border border-border bg-background px-1.5 text-[10px] font-bold leading-none text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label={`Reset ${label} to ${resetValue}${suffix}`}
            >
              Reset
            </button>
          ) : null}
        </span>
      </span>
      <Slider
        aria-label={label}
        data-testid={testId}
        min={min}
        max={max}
        step={step}
        value={[displayValue]}
        disabled={disabled}
        tabIndex={disabled ? -1 : 0}
        centerMarkPercent={min < resetValue && resetValue < max ? ((resetValue - min) / (max - min)) * 100 : undefined}
        onKeyDown={handleKeyDown}
        onValueChange={(next) => handleChange(firstValue(next))}
        onValueCommitted={onPreview ? (next) => commit(firstValue(next)) : undefined}
      />
    </label>
  )
}
