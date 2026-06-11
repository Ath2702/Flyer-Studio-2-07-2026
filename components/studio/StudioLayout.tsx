"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowLeft, Save, Settings } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { toast } from "sonner"

import { Canvas } from "@/components/studio/Canvas"
import { ExportMenu } from "@/components/studio/ExportMenu"
import { RightPanel } from "@/components/studio/RightPanel"
import { ToolSidebar, type StudioTool } from "@/components/studio/ToolSidebar"
import { EditProductDialog } from "@/components/product-editor/EditProductDialog"
import { ProductLookupDialog } from "@/components/product-lookup/ProductLookupDialog"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { APP_BRAND } from "@/lib/brand"
import { createDemoFlyer } from "@/lib/sample-data"
import { getStoreProfile, useStoreProfile } from "@/lib/store-profile"
import type { Flyer, ProductState } from "@/lib/types"

export function StudioLayout({ flyerId }: { flyerId: string }) {
  const storeProfile = useStoreProfile()
  const [profileDefaultsApplied, setProfileDefaultsApplied] = useState(false)
  const [flyer, setFlyer] = useState<Flyer>(() => {
    const profile = getStoreProfile()
    return {
      ...createDemoFlyer(flyerId === "demo-flyer" ? "weekend-big-deals" : flyerId, flyerId),
      paper_size: profile.default_paper_size,
      primary_color: profile.primary_color,
      accent_color: profile.accent_color,
    }
  })
  const [activeTool, setActiveTool] = useState<StudioTool>("images")
  const [editingProduct, setEditingProduct] = useState<ProductState | undefined>()
  const [lookupFor, setLookupFor] = useState<string | null>(null)
  const canvasRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (profileDefaultsApplied) return
    setFlyer((current) => ({
      ...current,
      paper_size: storeProfile.default_paper_size,
      primary_color: storeProfile.primary_color,
      accent_color: storeProfile.accent_color,
    }))
    setProfileDefaultsApplied(true)
  }, [profileDefaultsApplied, storeProfile])

  function updateProduct(next: ProductState) {
    setFlyer((current) => ({
      ...current,
      product_states: current.product_states.map((state) => (state.positionIndex === next.positionIndex ? next : state)),
    }))
    setEditingProduct(undefined)
    toast.success("Product updated")
  }

  function updateText(regionId: string, value: string) {
    setFlyer((current) => ({
      ...current,
      editable_text_overrides: {
        ...current.editable_text_overrides,
        [regionId]: value,
      },
    }))
  }

  function handleAction(productId: string, action: "edit" | "swap" | "colors" | "remove") {
    if (action === "edit") setEditingProduct(flyer.product_states.find((state) => state.productId === productId))
    if (action === "swap") setLookupFor(productId)
    if (action === "remove") {
      setFlyer((current) => ({
        ...current,
        product_states: current.product_states.filter((state) => state.productId !== productId),
      }))
    }
    if (action === "colors") setActiveTool("colors")
  }

  return (
    <div className="flex h-[calc(100vh-64px)] min-h-0 flex-col bg-[#f7f7f8]">
      <header className="flex h-auto shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 items-center gap-2 border-r pr-3">
            <Image src={APP_BRAND.logoSrc} alt={APP_BRAND.logoAlt} width={144} height={48} className="h-8 w-32 object-contain" />
          </div>
          <Link href="/templates" className="inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] hover:bg-muted">
            <ArrowLeft aria-hidden className="size-4" />
          </Link>
          <input
            className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none sm:w-72"
            value={flyer.title}
            onChange={(event) => setFlyer({ ...flyer, title: event.target.value })}
            aria-label="Flyer title"
          />
          <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700">Editing</span>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Sheet>
            <SheetTrigger
              render={
                <Button variant="outline" className="lg:hidden">
                  <Settings className="size-4" aria-hidden /> Settings
                </Button>
              }
            />
            <SheetContent side="right" className="w-[88vw] max-w-sm p-0">
              <SheetHeader className="border-b">
                <SheetTitle>{activeTool} Settings</SheetTitle>
              </SheetHeader>
              <RightPanel activeTool={activeTool} flyer={flyer} onChange={setFlyer} className="h-full border-l-0" />
            </SheetContent>
          </Sheet>
          <Button variant="outline" onClick={() => toast.success("Saved")}>
            <Save aria-hidden /> Save
          </Button>
          <ExportMenu flyer={flyer} canvasRef={canvasRef} />
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[72px_minmax(0,1fr)_360px]">
        <ToolSidebar activeTool={activeTool} onChange={setActiveTool} className="hidden lg:flex" />
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#f7f7f8]">
          <div className="mx-auto w-full max-w-3xl shrink-0 p-4 pb-2">
            <div className="rounded-[8px] border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm font-semibold text-yellow-900">
              Click on any text with a dashed underline to edit it directly.
            </div>
          </div>
          <div className="flex-1 overflow-auto p-4 pt-2 sm:p-6 sm:pt-3">
            <div className="flex min-h-full flex-col items-center">
              <Canvas ref={canvasRef} flyer={flyer} onTextEdit={updateText} onProductCardAction={handleAction} />
              <div className="mt-4 flex justify-center">
                <div className="rounded-full border bg-background px-4 py-2 text-sm font-semibold">Page 1 of 1 &nbsp; + Add Page PRO</div>
              </div>
            </div>
          </div>
        </main>
        <RightPanel activeTool={activeTool} flyer={flyer} onChange={setFlyer} className="hidden lg:block" />
        <ToolSidebar activeTool={activeTool} onChange={setActiveTool} variant="bar" className="lg:hidden" />
      </div>
      <EditProductDialog state={editingProduct} open={Boolean(editingProduct)} onOpenChange={(open) => !open && setEditingProduct(undefined)} onSave={updateProduct} />
      <ProductLookupDialog
        open={Boolean(lookupFor)}
        onOpenChange={(open) => !open && setLookupFor(null)}
        onPick={(pick) => {
          if (!lookupFor) return
          setFlyer((current) => ({
            ...current,
            product_states: current.product_states.map((state) =>
              state.productId === lookupFor
                ? {
                    ...state,
                    override: {
                      ...state.override,
                      image_url: pick.image_url,
                      name: pick.display_name,
                      sale_price: pick.price ?? state.override.sale_price,
                      regular_price: pick.mrp ?? state.override.regular_price,
                    },
                  }
                : state
            ),
          }))
          setLookupFor(null)
        }}
      />
    </div>
  )
}
