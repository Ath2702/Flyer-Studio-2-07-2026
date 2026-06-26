"use client"

import { useMemo, type ComponentType } from "react"
import { LayoutGrid, PanelBottom } from "lucide-react"

import { resolveFlyerSurfacePalette } from "@/lib/flyer/palette-resolver"
import { useEditorStore } from "@/lib/editor-store"

// A small floating backup control in the gap between the canvas and the right
// panel. Lets a shopkeeper override the Grid and Footer colour in one tap when
// the auto palette isn't quite right — without opening the full Colors module.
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
  onChange,
  testId,
}: {
  label: string
  icon: ComponentType<{ className?: string }>
  color: string
  fallback: string
  onChange: (value: string) => void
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
        onChange={(event) => onChange(event.target.value.toUpperCase())}
        className="absolute inset-0 cursor-pointer opacity-0"
      />
    </label>
  )
}

export function QuickPaletteBar() {
  const zones = useEditorStore((state) => state.zones)
  const updateZones = useEditorStore((state) => state.updateZones)
  const surface = useMemo(() => (zones ? resolveFlyerSurfacePalette(zones) : null), [zones])

  if (!zones) return null

  const gridColor = surface?.gridBackground ?? zones.productGrid.productAreaBackground ?? "#F8FAFC"
  const footerColor = surface?.footerBackground ?? zones.footer.backgroundColor ?? "#111827"

  // Grid is written as a manual override so it keeps winning across hero/palette
  // changes (matches the Colors module + applyPaletteToZones behaviour).
  const setGrid = (value: string) =>
    updateZones((current) => ({
      ...current,
      productGrid: { ...current.productGrid, productAreaBackground: value, productAreaBackgroundOverride: true },
    }))
  const setFooter = (value: string) =>
    updateZones((current) => ({ ...current, footer: { ...current.footer, backgroundColor: value } }))

  return (
    <div
      data-editor-only="true"
      data-export-ignore="true"
      data-testid="quick-palette-bar"
      className="editor-chrome absolute right-2 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-2 rounded-full border bg-background/95 p-1.5 shadow-md backdrop-blur"
    >
      <span className="px-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">Color</span>
      <SwatchButton label="Grid background color" icon={LayoutGrid} color={gridColor} fallback="#F8FAFC" onChange={setGrid} testId="quick-grid-color" />
      <SwatchButton label="Footer background color" icon={PanelBottom} color={footerColor} fallback="#111827" onChange={setFooter} testId="quick-footer-color" />
    </div>
  )
}
