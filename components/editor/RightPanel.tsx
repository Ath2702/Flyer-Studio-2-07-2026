"use client"

import { useEffect } from "react"
import dynamic from "next/dynamic"

import { UniversalCanvasControls } from "@/components/editor/panels/UniversalCanvasControls"
import { useEditorStore } from "@/lib/editor-store"
import { cn } from "@/lib/utils"

function PanelLoading() {
  return <div className="p-4 text-sm font-semibold text-muted-foreground">Loading panel...</div>
}

const TemplatePicker = dynamic(() => import("@/components/editor/panels/TemplatePicker").then((mod) => mod.TemplatePicker), { loading: PanelLoading, ssr: false })
const ProductsEditor = dynamic(() => import("@/components/editor/panels/ProductsEditor").then((mod) => mod.ProductsEditor), { loading: PanelLoading, ssr: false })
const ImageEditor = dynamic(() => import("@/components/editor/panels/ImageEditor").then((mod) => mod.ImageEditor), { loading: PanelLoading, ssr: false })
const TextEditor = dynamic(() => import("@/components/editor/panels/TextEditor").then((mod) => mod.TextEditor), { loading: PanelLoading, ssr: false })
const ColorEditor = dynamic(() => import("@/components/editor/panels/ColorEditor").then((mod) => mod.ColorEditor), { loading: PanelLoading, ssr: false })
const GridEditor = dynamic(() => import("@/components/editor/panels/GridEditor").then((mod) => mod.GridEditor), { loading: PanelLoading, ssr: false })
const StoreEditor = dynamic(() => import("@/components/editor/panels/StoreEditor").then((mod) => mod.StoreEditor), { loading: PanelLoading, ssr: false })
const ExportPanel = dynamic(() => import("@/components/editor/panels/ExportPanel").then((mod) => mod.ExportPanel), { loading: PanelLoading, ssr: false })

export function RightPanel({ className }: { className?: string }) {
  const activeTool = useEditorStore((state) => state.activeTool)
  const showUniversalControls = activeTool !== "export"

  useEffect(() => {
    const warmPanels = () => {
      void import("@/components/editor/panels/TemplatePicker")
      void import("@/components/editor/panels/ImageEditor")
      void import("@/components/editor/panels/TextEditor")
      void import("@/components/editor/panels/GridEditor")
      void import("@/components/editor/panels/StoreEditor")
      void import("@/components/editor/panels/ExportPanel")
    }
    const canUseIdleCallback = "requestIdleCallback" in window
    const idle = canUseIdleCallback ? window.requestIdleCallback(warmPanels, { timeout: 2500 }) : undefined
    const timeout = canUseIdleCallback ? null : window.setTimeout(warmPanels, 1200)
    return () => {
      if (idle !== undefined) window.cancelIdleCallback?.(idle)
      if (timeout) window.clearTimeout(timeout)
    }
  }, [])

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
    <aside data-testid="right-panel" className={cn("h-full w-full overflow-x-hidden overflow-y-auto border-l bg-background lg:w-[clamp(340px,24vw,400px)]", className)}>
      {showUniversalControls ? (
        <div className="grid gap-4 p-4 pb-0">
          <UniversalCanvasControls />
        </div>
      ) : null}
      {panel()}
    </aside>
  )
}
