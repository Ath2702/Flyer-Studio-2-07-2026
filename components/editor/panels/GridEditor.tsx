"use client"

import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { makeDefaultProductState } from "@/lib/flyer"
import { useEditorStore } from "@/lib/editor-store"
import type { FlyerZones, PaperSize } from "@/lib/types"

type Columns = FlyerZones["productGrid"]["columns"]
type BadgeStyle = FlyerZones["productGrid"]["priceBadgeStyle"]

export function GridEditor() {
  const zones = useEditorStore((state) => state.zones)
  const paperSize = useEditorStore((state) => state.paperSize)
  const isGridEditing = useEditorStore((state) => state.isGridEditing)
  const productStates = useEditorStore((state) => state.productStates)
  const setPaperSize = useEditorStore((state) => state.setPaperSize)
  const setGridEditing = useEditorStore((state) => state.setGridEditing)
  const setProductStates = useEditorStore((state) => state.setProductStates)
  const updateZones = useEditorStore((state) => state.updateZones)

  function applyQuickLayout(layoutName: "uniform" | "hero-grid" | "center-stage" | "twin-peaks" | "compact") {
    if (!zones) return

    const ids = zones.productGrid.productIds
    const columns = layoutName === "compact" ? 5 : layoutName === "twin-peaks" ? 2 : zones.productGrid.columns === "auto" ? 3 : zones.productGrid.columns
    const gap = zones.productGrid.cardSpacing
    const width = Math.round((746 - gap * (Number(columns) - 1)) / Number(columns) / 8) * 8
    const baseHeight = layoutName === "compact" ? 136 : 176
    const nextStates = ids.map((id, index) => {
      const existing = productStates.find((state) => state.productId === id) ?? makeDefaultProductState(id, index)
      const row = Math.floor(index / Number(columns))
      const column = index % Number(columns)
      const featured = layoutName === "center-stage" && index === 0
      const twinPeak = layoutName === "twin-peaks" && index < 2

      return {
        ...existing,
        layout: {
          x: featured ? 176 : column * (width + gap),
          y: featured ? 0 : twinPeak ? 0 : row * (baseHeight + gap) + (layoutName === "center-stage" ? 216 : 0),
          w: featured ? 392 : width,
          h: featured ? 208 : twinPeak ? 208 : baseHeight,
        },
      }
    })

    setProductStates([
      ...productStates.filter((state) => !ids.includes(state.productId)),
      ...nextStates,
    ])
    updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, columns, productCount: ids.length } }))
    setGridEditing(true)
  }

  return (
    <div data-editor-panel="grid" data-testid="panel-grid" className="grid gap-4 p-4">
      <header>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Grid</div>
        <h2 className="mt-1 text-lg font-bold">Product layout</h2>
      </header>
      <Card className="gap-4 rounded-lg p-4">
        <SegmentedToggle<PaperSize> label="Paper size" value={paperSize} options={[{ label: "A5", value: "A5" }, { label: "A4", value: "A4" }, { label: "A3", value: "A3" }, { label: "Social", value: "Social" }]} testIdPrefix="paper" onChange={setPaperSize} />
        <Toggle label="Grid edit mode" checked={isGridEditing} onChange={setGridEditing} />
        <SegmentedToggle<Columns> label="Product grid columns" value={zones?.productGrid.columns ?? "auto"} options={[{ label: "2", value: 2 }, { label: "3", value: 3 }, { label: "4", value: 4 }, { label: "5", value: 5 }, { label: "Auto", value: "auto" }]} testIdPrefix="columns" onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, columns: value } }))} />
        <label className="grid gap-2 text-sm font-medium">
          Product count
          <input
            className="h-8 rounded-lg border bg-background px-2"
            type="number"
            min={1}
            max={30}
            value={zones?.productGrid.productCount ?? 0}
            onChange={(event) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, productCount: Number(event.target.value) } }))}
          />
        </label>
      </Card>
      <Card className="gap-4 rounded-lg p-4">
        <LabeledSlider label="Card spacing" min={4} max={32} value={zones?.productGrid.cardSpacing ?? 14} suffix="px" testId="slider-card-spacing" onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, cardSpacing: value } }))} />
        <LabeledSlider label="Card radius" min={0} max={32} value={zones?.productGrid.cardRadius ?? 18} suffix="px" testId="slider-card-radius" onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, cardRadius: value } }))} />
        <LabeledSlider label="Product image scale" min={0.5} max={1.5} step={0.05} value={zones?.productGrid.imageScale ?? 1} testId="slider-product-image-scale" onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, imageScale: value } }))} />
        <SegmentedToggle<BadgeStyle> label="Price badge style" value={zones?.productGrid.priceBadgeStyle ?? "red-left"} options={[{ label: "Left", value: "red-left" }, { label: "Float", value: "red-floating" }, { label: "Box", value: "boxed" }, { label: "Pill", value: "pill" }]} testIdPrefix="price-badge" onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, priceBadgeStyle: value } }))} />
        <LabeledSlider label="Price badge size" min={-40} max={40} value={zones?.productGrid.priceBadgeSize ?? 0} suffix="%" testId="slider-price-badge-size" onChange={(value) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, priceBadgeSize: value } }))} />
        <Select value={zones?.productGrid.priceBadgeStyle ?? "red-left"} onValueChange={(value) => value && updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, priceBadgeStyle: value as BadgeStyle } }))}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="red-left">Red-left price container</SelectItem>
            <SelectItem value="red-floating">Floating price container</SelectItem>
            <SelectItem value="boxed">Boxed price container</SelectItem>
            <SelectItem value="pill">Pill price container</SelectItem>
          </SelectContent>
        </Select>
        <Toggle label="Show product name" checked={Boolean(zones?.productGrid.showProductName)} onChange={(checked) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, showProductName: checked } }))} />
        <Toggle label="Show MRP" checked={Boolean(zones?.productGrid.showMRP)} onChange={(checked) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, showMRP: checked } }))} />
        <Toggle label="Show discount" checked={Boolean(zones?.productGrid.showDiscount)} onChange={(checked) => updateZones((oldZones) => ({ ...oldZones, productGrid: { ...oldZones.productGrid, showDiscount: checked } }))} />
        <Button type="button" variant="outline" onClick={() => setGridEditing(!isGridEditing)}>
          {isGridEditing ? "Finish grid layout" : "Edit grid layout"}
        </Button>
      </Card>
      <Card className="gap-3 rounded-lg p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Quick layouts</div>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" onClick={() => applyQuickLayout("uniform")}>Uniform Grid</Button>
          <Button type="button" variant="outline" onClick={() => applyQuickLayout("hero-grid")}>Hero Top + Grid</Button>
          <Button type="button" variant="outline" onClick={() => applyQuickLayout("center-stage")}>Center Stage</Button>
          <Button type="button" variant="outline" onClick={() => applyQuickLayout("twin-peaks")}>Twin Peaks</Button>
          <Button type="button" variant="outline" className="col-span-2" onClick={() => applyQuickLayout("compact")}>Compact Deals</Button>
        </div>
      </Card>
    </div>
  )
}
