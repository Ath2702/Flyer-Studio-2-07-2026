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
}: LabeledSliderProps) {
  const [displayValue, setDisplayValue] = useState(value)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setDisplayValue(value)
  }, [value])

  useEffect(() => () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
  }, [])

  function handleChange(nextValue: number) {
    if (disabled) return
    setDisplayValue(nextValue)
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

  function handleReset() {
    if (disabled || !onReset) return
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
    setDisplayValue(resetValue)
    onReset()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return
    const stepValue = step || 1
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault()
      handleChange(clamp(displayValue + stepValue, min, max))
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault()
      handleChange(clamp(displayValue - stepValue, min, max))
    } else if (event.key === "Home") {
      event.preventDefault()
      handleChange(min)
    } else if (event.key === "End") {
      event.preventDefault()
      handleChange(max)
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
      />
    </label>
  )
}
