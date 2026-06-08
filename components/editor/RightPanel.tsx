"use client"

import { ColorEditor } from "@/components/editor/panels/ColorEditor"
import { ExportPanel } from "@/components/editor/panels/ExportPanel"
import { GridEditor } from "@/components/editor/panels/GridEditor"
import { ImageEditor } from "@/components/editor/panels/ImageEditor"
import { ProductsEditor } from "@/components/editor/panels/ProductsEditor"
import { StoreEditor } from "@/components/editor/panels/StoreEditor"
import { TemplatePicker } from "@/components/editor/panels/TemplatePicker"
import { TextEditor } from "@/components/editor/panels/TextEditor"
import { useEditorStore } from "@/lib/editor-store"
import { cn } from "@/lib/utils"

export function RightPanel({ className }: { className?: string }) {
  const activeTool = useEditorStore((state) => state.activeTool)

  function panel() {
    switch (activeTool) {
      case "templates":
        return <TemplatePicker />
      case "products":
        return <ProductsEditor />
      case "images":
        return <ImageEditor />
      case "text":
        return <TextEditor />
      case "colors":
        return <ColorEditor />
      case "grid":
        return <GridEditor />
      case "store":
        return <StoreEditor />
      case "export":
        return <ExportPanel />
      default:
        return <ProductsEditor />
    }
  }

  return (
    <aside data-testid="right-panel" className={cn("h-full w-full overflow-y-auto border-l bg-background lg:w-[320px]", className)}>
      {panel()}
    </aside>
  )
}
