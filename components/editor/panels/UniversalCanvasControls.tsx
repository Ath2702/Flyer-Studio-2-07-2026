"use client"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useEditorStore } from "@/lib/editor-store"
import { DEFAULT_QUICK_GRID_LAYOUT_ID, getQuickGridLayout, type QuickGridLayoutId } from "@/lib/grid-layouts"
import type { ProductGridLayoutType } from "@/lib/types"

type UniversalLayoutValue =
  | ProductGridLayoutType
  | Extract<QuickGridLayoutId, "hero-top-left" | "railroad" | "twin-peaks" | "banner-breaker" | "mosaic">
type UniversalQuickLayoutId = Extract<QuickGridLayoutId, "hero-top-left" | "railroad" | "twin-peaks" | "banner-breaker" | "mosaic">

const UNIVERSAL_LAYOUT_OPTIONS: Array<{ value: UniversalLayoutValue; label: string }> = [
  { value: "uniform_5x3", label: "Uniform 5x3" },
  { value: "uniform_4x3", label: "Uniform 4x3" },
  { value: "hero-top-left", label: "Hero Top-Left" },
  { value: "railroad", label: "Railroad" },
  { value: "twin-peaks", label: "Twin Peaks" },
  { value: "banner-breaker", label: "Banner Breaker" },
  { value: "mosaic", label: "Mosaic" },
]

const universalQuickLayoutIds = new Set<UniversalLayoutValue>(UNIVERSAL_LAYOUT_OPTIONS.map((option) => option.value))

function isUniversalLayoutValue(value: string): value is UniversalLayoutValue {
  return universalQuickLayoutIds.has(value as UniversalLayoutValue)
}

function isQuickLayoutValue(value: UniversalLayoutValue): value is UniversalQuickLayoutId {
  return value !== "uniform_5x3" && value !== "uniform_4x3" && value !== "mosaic_spice" && value !== "hero_mixed"
}

export function UniversalCanvasControls() {
  const zones = useEditorStore((state) => state.zones)
  const isGridEditing = useEditorStore((state) => state.isGridEditing)
  const setGridEditing = useEditorStore((state) => state.setGridEditing)
  const updateZones = useEditorStore((state) => state.updateZones)

  const productGrid = zones?.productGrid
  const activeLayoutId = productGrid?.grid_layout?.layout_id
  const productSlotCount = productGrid?.productIds.length || productGrid?.productCount || 0
  const hasProducts = productSlotCount > 0
  const columns = productGrid?.grid_layout?.columns ?? productGrid?.columns
  const columnLabel = columns === "auto" || !columns ? "Auto" : columns
  const selectedLayout = activeLayoutId === DEFAULT_QUICK_GRID_LAYOUT_ID
    ? "uniform_5x3"
    : activeLayoutId && isUniversalLayoutValue(activeLayoutId)
      ? activeLayoutId
      : productGrid?.gridLayoutType === "uniform_4x3"
        ? "uniform_4x3"
        : productGrid?.gridLayoutType === "uniform_5x3"
          ? "uniform_5x3"
          : ""

  function applyLayout(value: UniversalLayoutValue) {
    if (!hasProducts) return

    updateZones((oldZones) => {
      const slotCount = oldZones.productGrid.productIds.length || oldZones.productGrid.productCount || 0

      if (value === "uniform_4x3") {
        return {
          ...oldZones,
          productGrid: {
            ...oldZones.productGrid,
            columns: 4,
            gridLayoutType: "uniform_4x3",
            grid_layout: undefined,
          },
        }
      }

      if (value === "uniform_5x3") {
        return {
          ...oldZones,
          productGrid: {
            ...oldZones.productGrid,
            columns: 5,
            gridLayoutType: "uniform_5x3",
            grid_layout: getQuickGridLayout(DEFAULT_QUICK_GRID_LAYOUT_ID, slotCount),
          },
        }
      }

      if (isQuickLayoutValue(value)) {
        return {
          ...oldZones,
          productGrid: {
            ...oldZones.productGrid,
            gridLayoutType: "uniform_5x3",
            grid_layout: getQuickGridLayout(value, slotCount),
          },
        }
      }

      return oldZones
    })
  }

  return (
    <Card className="gap-3 rounded-lg p-4" data-testid="universal-canvas-controls">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Canvas controls</div>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-bold">Grid editing</div>
          <div className="text-xs text-muted-foreground">
            {hasProducts ? `${columnLabel} columns · ${productSlotCount} products` : "Load products to edit grid"}
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant={isGridEditing ? "default" : "outline"}
          disabled={!hasProducts}
          onClick={() => setGridEditing(!isGridEditing)}
        >
          {isGridEditing ? "Finish editing" : "Edit grid"}
        </Button>
      </div>
      {isGridEditing && hasProducts ? (
        <p className="-mt-1 text-xs text-muted-foreground">Move and resize product cards directly on the flyer.</p>
      ) : null}
      <label className="grid gap-1 text-xs font-semibold">
        Quick layout
        <select
          data-testid="universal-grid-layout-select"
          className="h-9 rounded-lg border border-input bg-background px-2 text-sm font-medium text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          value={selectedLayout}
          disabled={!hasProducts}
          onChange={(event) => {
            if (isUniversalLayoutValue(event.target.value)) applyLayout(event.target.value)
          }}
        >
          {!selectedLayout ? <option value="">Template layout</option> : null}
          {UNIVERSAL_LAYOUT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    </Card>
  )
}
