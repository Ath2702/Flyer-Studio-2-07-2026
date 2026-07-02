"use client"

import { useEffect, useRef } from "react"
import * as Sentry from "@sentry/nextjs"

import { heroPaletteImageHash, shouldRegenerateHeroPalette } from "@/lib/flyer/palette-extraction"
import { applyPaletteToZones } from "@/lib/palette/apply-to-zones"
import { readHeroPixels } from "@/lib/palette/hero-pixels"
import type { PaletteWrapper } from "@/lib/palette/wrapper"
import { useEditorStore } from "@/lib/editor-store"

// Hero Palette Engine v2 — auto-application.
//
// When a *fresh* template is opened (no saved draft, no user edits, no palette
// wrapper yet) we extract the actual hero image colours and apply the engine's
// palette, so the grid/footer match the hero (e.g. a purple Flash-Sale hero gets
// a purple footer) instead of an unrelated template-family default.
//
// Strict guards keep this safe — it never runs for a dirty flyer, a local draft,
// an AI Lab flyer, explicit surface overrides, or any flyer that already carries
// a palette (curated, user, or previously hero-extracted). Failures (CORS-tainted
// hero, offline) are silent and simply leave the existing family/curated palette
// in place. Legacy flat-style flyers whose grid/footer already differ from the
// template defaults are also treated as customized and left untouched.

function scheduleIdleWork(callback: () => void): () => void {
  if (typeof window === "undefined") return () => undefined
  if ("requestIdleCallback" in window) {
    const idleId = window.requestIdleCallback(callback, { timeout: 1500 })
    return () => window.cancelIdleCallback?.(idleId)
  }
  const timeoutId = globalThis.setTimeout(callback, 150)
  return () => globalThis.clearTimeout(timeoutId)
}

function recordPaletteExtractionFailure(reason: string, heroUrl: string) {
  Sentry.addBreadcrumb({
    category: "palette_extraction_failed",
    level: "warning",
    data: {
      reason,
      heroUrl,
      ua: typeof navigator !== "undefined" ? navigator.userAgent : "unknown",
    },
  })
}

function shouldUseServerExtractionFirst() {
  if (typeof navigator === "undefined") return false
  return navigator.maxTouchPoints > 0 || (typeof window !== "undefined" && window.matchMedia?.("(hover: none)").matches)
}

export function HeroPaletteAutoSync({ flyerId }: { flyerId: string }) {
  const heroSrc = useEditorStore((state) => state.zones?.hero.backgroundImage ?? null)
  const styleJson = useEditorStore((state) => state.zones?.style_json)
  const updateZones = useEditorStore((state) => state.updateZones)
  const processedHeroRef = useRef<string | null>(null)

  useEffect(() => {
    if (typeof window === "undefined") return
    // AI Lab flyers own their palette.
    if (flyerId.startsWith("ai-")) return

    // NOTE: we intentionally do NOT bail just because a local draft exists. A
    // freshly-applied template autosaves a draft almost immediately, and that draft
    // still carries the raw family palette (red border / green footer from
    // getTemplatePalette, which ignores the hero). Bailing on "draft exists" meant
    // the hero palette never ran for those templates. `shouldRegenerateHeroPalette`
    // below reads the (draft-loaded) zones and already refuses to run when the grid/
    // footer are customized, a manual override flag is set, or a hero/curated palette
    // is already established — so user edits are still protected. `isDirty` protects
    // an in-progress edit that hasn't been persisted to style_json yet.
    const store = useEditorStore.getState()
    const zones = store.zones
    if (!zones || store.isDirty) return
    if (!heroSrc) return
    if (!shouldRegenerateHeroPalette(zones)) return
    if (processedHeroRef.current === heroSrc) return

    let cancelled = false
    const cancelIdleWork = scheduleIdleWork(() => void (async () => {
      // Claim the hero only once the work actually starts. Setting this BEFORE
      // scheduling (the old code) broke under React StrictMode's dev double-invoke:
      // run 1 marked it processed + scheduled, cleanup cancelled that work, then
      // run 2 saw "already processed" and skipped — so extraction never ran in dev.
      if (cancelled) return
      processedHeroRef.current = heroSrc
      let pixels: number[] | null = null
      let clientFailureReason = "no-pixels"
      const serverFirst = shouldUseServerExtractionFirst()
      if (!serverFirst) {
        try {
          pixels = await readHeroPixels(heroSrc)
        } catch (error) {
          clientFailureReason = error instanceof Error ? error.name || error.message : "client-extraction-error"
        }
      }
      if (cancelled) return
      if (!pixels && !serverFirst) recordPaletteExtractionFailure(clientFailureReason, heroSrc)
      try {
        const response = await fetch("/api/templates/palette-from-hero", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(pixels ? { pixels } : { imageUrl: heroSrc }),
            imageHash: heroPaletteImageHash(heroSrc),
          }),
        })
        if (!response.ok) return
        const data = (await response.json()) as { wrapper?: PaletteWrapper }
        const wrapper = data.wrapper
        if (cancelled || !wrapper) return

        // Re-check guards after the async gap: the user may have started editing.
        const live = useEditorStore.getState()
        if (live.isDirty || !shouldRegenerateHeroPalette(live.zones)) return

        updateZones((oldZones) => ({
          ...applyPaletteToZones(oldZones, wrapper.palette, { syncProductAreaBackground: true }),
          style_json: wrapper,
        }))
      } catch (error) {
        recordPaletteExtractionFailure(
          error instanceof Error ? error.name || error.message : "server-fallback-error",
          heroSrc
        )
        // Best-effort enhancement only; family/curated palette stays in place.
      }
    })())

    return () => {
      cancelled = true
      cancelIdleWork()
    }
  }, [flyerId, heroSrc, styleJson, updateZones])

  return null
}
