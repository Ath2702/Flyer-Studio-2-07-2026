"use client"

import { useEffect, useMemo, useState, type ComponentType } from "react"
import { LayoutGrid, PanelBottom, PencilRuler, RotateCcw } from "lucide-react"

import { useRafColorPreview } from "@/components/editor/controls/useRafColorPreview"
import { resolveFlyerSurfacePalette } from "@/lib/flyer/palette-resolver"
import { getTemplateBySlug, sampleTemplates } from "@/lib/sample-templates"
import { useEditorStore } from "@/lib/editor-store"
import { cn } from "@/lib/utils"
import type { FlyerZones } from "@/lib/types"

// A small floating backup control in the gap between the canvas and the right
// panel. Top: a quick Grid-editing on/off toggle. Below it: a collapsible Colour
// section to override the Grid and Footer colour in one tap when the auto palette
// isn't quite right — without opening the full Grid / Colors modules.
// Editor-only chrome: it lives outside the exported flyer node and is marked
// data-export-ignore, so it never appears in WhatsApp/Print output.

const HEX = /^#[0-9a-fA-F]{6}$/

function toColorInputValue(value: string | undefined, fallback: string): string {
  const v = (value ?? "").trim()
  return (HEX.test(v) ? v : fallback).toUpperCase()
}

function normalizeHex(value: string) {
  const next = value.trim()
  if (!next) return ""
  return next.startsWith("#") ? next.toUpperCase() : `#${next.toUpperCase()}`
}

function SwatchButton({
  label,
  icon: Icon,
  color,
  fallback,
  onPreview,
  onCommit,
  testId,
}: {
  label: string
  icon: ComponentType<{ className?: string }>
  color: string
  fallback: string
  onPreview: (value: string) => void
  onCommit: (value: string) => void
  testId: string
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(toColorInputValue(color, fallback))
  const { schedulePreview } = useRafColorPreview(onPreview)
  const currentValue = toColorInputValue(color, fallback)

  useEffect(() => {
    setDraft(currentValue)
  }, [currentValue])

  function preview(value: string) {
    const next = normalizeHex(value)
    setDraft(next)
    if (HEX.test(next)) schedulePreview(next)
  }

  function commit(value: string) {
    const next = normalizeHex(value)
    setDraft(next)
    if (HEX.test(next)) onCommit(next)
  }

  return (
    <div data-testid={testId} className="relative">
      <button
        type="button"
        title={label}
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="grid size-9 place-items-center rounded-full border border-white/60 shadow-sm ring-1 ring-black/10 transition hover:scale-105"
        style={{ background: currentValue }}
      >
        {/* mix-blend keeps the icon visible on any swatch colour (light or dark). */}
        <Icon className="size-4 text-white mix-blend-difference" />
      </button>
      {open ? (
        <div className="absolute right-11 top-1/2 z-50 w-48 -translate-y-1/2 rounded-lg border bg-popover p-3 text-popover-foreground shadow-xl">
          <div className="mb-2 text-xs font-bold leading-tight">{label}</div>
          <div className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-2">
            <input
              type="color"
              aria-label={`${label} picker`}
              value={currentValue}
              onInput={(event) => preview((event.target as HTMLInputElement).value)}
              onChange={(event) => {
                if (event.nativeEvent.type === "input") return
                commit(event.target.value)
              }}
              className="h-10 w-14 cursor-pointer rounded-md border bg-transparent p-1"
            />
            <input
              aria-label={`${label} hex`}
              value={draft}
              onChange={(event) => preview(event.target.value)}
              onBlur={(event) => commit(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  commit(event.currentTarget.value)
                  setOpen(false)
                }
                if (event.key === "Escape") setOpen(false)
              }}
              className="h-10 min-w-0 rounded-md border bg-background px-2 font-mono text-xs uppercase text-foreground"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              commit(draft)
              setOpen(false)
            }}
            className="mt-2 h-8 w-full rounded-md border bg-background text-xs font-semibold hover:bg-muted"
          >
            Done
          </button>
        </div>
      ) : null}
    </div>
  )
}

export function QuickPaletteBar() {
  const zones = useEditorStore((state) => state.zones)
  const updateZones = useEditorStore((state) => state.updateZones)
  const updateZonesPreview = useEditorStore((state) => state.updateZonesPreview)
  const isGridEditing = useEditorStore((state) => state.isGridEditing)
  const setGridEditing = useEditorStore((state) => state.setGridEditing)
  const surface = useMemo(() => (zones ? resolveFlyerSurfacePalette(zones) : null), [zones])
  const [colorOpen, setColorOpen] = useState(true)

  if (!zones) return null

  const gridColor = surface?.gridBackground ?? zones.productGrid.productAreaBackground ?? "#F8FAFC"
  const footerColor = surface?.footerBackground ?? zones.footer.backgroundColor ?? "#111827"

  // Grid is written as a manual override so it keeps winning across hero/palette
  // changes (matches the Colors module + applyPaletteToZones behaviour).
  const applyGrid = (value: string) => (current: FlyerZones) => ({
    ...current,
    productGrid: { ...current.productGrid, productAreaBackground: value, productAreaBackgroundOverride: true },
  })
  const applyFooter = (value: string) => (current: FlyerZones) => ({
    ...current,
    footer: { ...current.footer, backgroundColor: value, footerBackgroundOverride: true },
  })

  // Reset both surfaces back to the auto/template palette (clears the manual grid
  // override and re-derives footer from the hero), so users can undo a wrong pick.
  const resetToAuto = () => {
    const templateZones = zones.templateSlug
      ? getTemplateBySlug(zones.templateSlug)?.defaultZones ?? sampleTemplates[0].defaultZones
      : sampleTemplates[0].defaultZones
    updateZones((current) => {
      const baseline: FlyerZones = {
        ...current,
        productGrid: {
          ...current.productGrid,
          productAreaBackground: templateZones.productGrid.productAreaBackground,
          productAreaBackgroundOverride: false,
          gridBorderColor: templateZones.productGrid.gridBorderColor,
        },
        footer: { ...current.footer, backgroundColor: templateZones.footer.backgroundColor, footerBackgroundOverride: false, footerTextColorOverride: false, footerAccentColorOverride: false },
      }
      const palette = resolveFlyerSurfacePalette(baseline)
      return {
        ...current,
        productGrid: {
          ...current.productGrid,
          productAreaBackground: palette.gridBackground,
          productAreaBackgroundOverride: false,
          gridBorderColor: palette.gridBorder,
        },
        footer: { ...current.footer, backgroundColor: palette.footerBackground, footerBackgroundOverride: false, footerTextColorOverride: false, footerAccentColorOverride: false },
      }
    })
  }

  return (
    <div
      data-editor-only="true"
      data-export-ignore="true"
      data-testid="quick-palette-bar"
      className="editor-chrome absolute right-8 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-1.5 rounded-full border bg-background/95 p-1.5 shadow-md backdrop-blur"
    >
      {/* Grid editing on/off — quick access to move/resize products without opening
          the Grid panel. Highlights blue while active. */}
      <span className="px-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">Grid</span>
      <button
        type="button"
        data-testid="quick-grid-edit-toggle"
        aria-pressed={isGridEditing}
        title={isGridEditing ? "Exit grid editing" : "Edit grid — drag to move, resize from corners"}
        onClick={() => setGridEditing(!isGridEditing)}
        className={cn(
          "grid size-9 place-items-center rounded-full border transition hover:scale-105",
          isGridEditing
            ? "border-emerald-600 bg-emerald-600 text-white shadow"
            : "border-emerald-200 bg-background text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
        )}
      >
        <PencilRuler className="size-4" aria-hidden />
        <span className="sr-only">Toggle grid editing</span>
      </button>

      <div className="my-0.5 h-px w-6 bg-border" aria-hidden />

      {/* Colour section — collapsible. Click the COLOR label to open/close. */}
      <button
        type="button"
        data-testid="quick-palette-color-toggle"
        aria-expanded={colorOpen}
        onClick={() => setColorOpen((open) => !open)}
        className="px-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground transition hover:text-foreground"
      >
        Color
      </button>
      {colorOpen ? (
        <>
          <SwatchButton
            label="Grid background color"
            icon={LayoutGrid}
            color={gridColor}
            fallback="#F8FAFC"
            onPreview={(value) => updateZonesPreview(applyGrid(value))}
            onCommit={(value) => updateZones(applyGrid(value))}
            testId="quick-grid-color"
          />
          <SwatchButton
            label="Footer background color"
            icon={PanelBottom}
            color={footerColor}
            fallback="#111827"
            onPreview={(value) => updateZonesPreview(applyFooter(value))}
            onCommit={(value) => updateZones(applyFooter(value))}
            testId="quick-footer-color"
          />
          <button
            type="button"
            title="Reset grid & footer to the auto palette"
            data-testid="quick-palette-reset"
            onClick={resetToAuto}
            className="grid size-7 place-items-center rounded-full border bg-background text-muted-foreground transition hover:text-foreground hover:shadow-sm"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            <span className="sr-only">Reset grid and footer colors</span>
          </button>
        </>
      ) : null}
    </div>
  )
}
