"use client"

import { useMemo, useState, type ComponentType } from "react"
import { LayoutGrid, PanelBottom, PencilRuler, RotateCcw } from "lucide-react"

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
  return HEX.test(v) ? v : fallback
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
  return (
    <label
      title={label}
      data-testid={testId}
      className="relative grid size-9 cursor-pointer place-items-center rounded-full border border-white/60 shadow-sm ring-1 ring-black/10 transition hover:scale-105"
      style={{ background: HEX.test(color) ? color : fallback }}
    >
      {/* mix-blend keeps the icon visible on any swatch colour (light or dark). */}
      <Icon className="size-4 text-white mix-blend-difference" />
      <input
        type="color"
        aria-label={label}
        value={toColorInputValue(color, fallback)}
        // onInput fires continuously while dragging in the picker → live preview
        // (no autosave/undo churn) for a smooth feel; onChange commits the value.
        onInput={(event) => onPreview((event.target as HTMLInputElement).value.toUpperCase())}
        onChange={(event) => onCommit(event.target.value.toUpperCase())}
        className="absolute inset-0 cursor-pointer opacity-0"
      />
    </label>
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
    footer: { ...current.footer, backgroundColor: value },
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
        footer: { ...current.footer, backgroundColor: templateZones.footer.backgroundColor },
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
        footer: { ...current.footer, backgroundColor: palette.footerBackground },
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
            ? "border-[#00AEEF] bg-[#00AEEF] text-white shadow"
            : "border-border bg-background text-muted-foreground hover:text-foreground"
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
