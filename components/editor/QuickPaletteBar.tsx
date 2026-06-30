"use client"

import { useEffect, useMemo, useRef, useState, type ComponentType } from "react"
import { LayoutGrid, PanelBottom, PencilRuler, Pipette, RotateCcw } from "lucide-react"
import { HexColorPicker } from "react-colorful"

import { useRafColorPreview } from "@/components/editor/controls/useRafColorPreview"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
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

type NativeEyeDropper = {
  open: () => Promise<{ sRGBHex: string }>
}

type NativeEyeDropperConstructor = new () => NativeEyeDropper

function getNativeEyeDropper(): NativeEyeDropperConstructor | null {
  if (typeof window === "undefined") return null
  return (window as Window & { EyeDropper?: NativeEyeDropperConstructor }).EyeDropper ?? null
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
  const skipCloseCommitRef = useRef(false)
  const { schedulePreview, cancelPreview } = useRafColorPreview(onPreview)
  const currentValue = toColorInputValue(color, fallback)
  const EyeDropper = getNativeEyeDropper()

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
    cancelPreview()
    if (HEX.test(next)) onCommit(next)
  }

  function closeAndCommit() {
    commit(draft)
    setOpen(false)
  }

  async function pickFromScreen() {
    if (!EyeDropper) return
    try {
      const result = await new EyeDropper().open()
      const next = normalizeHex(result.sRGBHex)
      if (!HEX.test(next)) return
      skipCloseCommitRef.current = true
      commit(next)
      setOpen(false)
    } catch {
      // Browser eyedropper rejects when the user cancels.
    }
  }

  return (
    <div data-testid={testId} className="relative">
      <Popover open={open} onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (!nextOpen) {
          if (skipCloseCommitRef.current) {
            skipCloseCommitRef.current = false
          } else {
            commit(draft)
          }
        }
      }}>
        <PopoverTrigger
          type="button"
          title={label}
          aria-label={label}
          aria-expanded={open}
          data-testid={`${testId}-toggle`}
          data-touch="true"
          data-color-swatch="true"
          className="grid size-9 place-items-center rounded-full border border-white/60 shadow-sm ring-1 ring-black/10 transition hover:scale-105"
          style={{ background: currentValue }}
          onPointerDown={(event) => event.stopPropagation()}
          onTouchStart={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          {/* mix-blend keeps the icon visible on any swatch colour (light or dark). */}
          <Icon className="size-4 text-white mix-blend-difference" />
        </PopoverTrigger>
        <PopoverContent side="left" align="center" sideOffset={8} collisionPadding={16} className="w-56 p-3">
          <div className="space-y-2">
            <div className="text-xs font-bold leading-tight">{label}</div>
            {EyeDropper ? (
              <button
                type="button"
                onClick={pickFromScreen}
                className="flex h-8 w-full items-center justify-start gap-2 rounded-md border bg-background px-2 text-xs font-semibold hover:bg-muted"
              >
                <Pipette className="size-3.5" aria-hidden />
                Pick color from screen
              </button>
            ) : null}
            <HexColorPicker color={currentValue} onChange={preview} style={{ width: 200, height: 160 }} />
            <input
              type="color"
              aria-label={`${label} picker`}
              value={currentValue}
              tabIndex={-1}
              onInput={(event) => preview((event.target as HTMLInputElement).value)}
              onChange={(event) => {
                if (event.nativeEvent.type === "input") return
                commit(event.target.value)
              }}
              className="sr-only pointer-events-none"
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
            <button
              type="button"
              onClick={closeAndCommit}
              className="h-8 w-full rounded-md border bg-background text-xs font-semibold hover:bg-muted"
            >
              Done
            </button>
          </div>
        </PopoverContent>
      </Popover>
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
    productGrid: { ...current.productGrid, productAreaBackground: value, productAreaBackgroundOverride: true, productAreaBackgroundManualOverride: true },
  })
  const applyFooter = (value: string) => (current: FlyerZones) => ({
    ...current,
    footer: { ...current.footer, backgroundColor: value, footerBackgroundOverride: true, footerBackgroundManualOverride: true },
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
          productAreaBackgroundManualOverride: false,
          gridBorderColor: templateZones.productGrid.gridBorderColor,
        },
        footer: { ...current.footer, backgroundColor: templateZones.footer.backgroundColor, footerBackgroundOverride: false, footerBackgroundManualOverride: false, footerTextColorOverride: false, footerAccentColorOverride: false },
      }
      const palette = resolveFlyerSurfacePalette(baseline)
      return {
        ...current,
        productGrid: {
          ...current.productGrid,
          productAreaBackground: palette.gridBackground,
          productAreaBackgroundOverride: false,
          productAreaBackgroundManualOverride: false,
          gridBorderColor: palette.gridBorder,
        },
        footer: { ...current.footer, backgroundColor: palette.footerBackground, footerBackgroundOverride: false, footerBackgroundManualOverride: false, footerTextColorOverride: false, footerAccentColorOverride: false },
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
