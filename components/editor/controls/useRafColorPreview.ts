"use client"

import { useCallback, useEffect, useRef } from "react"

export function useRafColorPreview(onPreview?: (value: string) => void, disabled = false) {
  const rafRef = useRef<number | null>(null)
  const latestRef = useRef("")
  const previewRef = useRef(onPreview)
  const disabledRef = useRef(disabled)

  useEffect(() => {
    previewRef.current = onPreview
  }, [onPreview])

  useEffect(() => {
    disabledRef.current = disabled
  }, [disabled])

  const cancelPreview = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [])

  const schedulePreview = useCallback((value: string) => {
    latestRef.current = value
    if (disabledRef.current || !previewRef.current) return
    if (rafRef.current !== null) return

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null
      if (!disabledRef.current) previewRef.current?.(latestRef.current)
    })
  }, [])

  useEffect(() => cancelPreview, [cancelPreview])

  return { schedulePreview, cancelPreview }
}
