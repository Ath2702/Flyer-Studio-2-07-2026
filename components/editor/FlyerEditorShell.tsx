"use client"

import { useEffect, useMemo, useState } from "react"

import { CanvasPreview } from "@/components/editor/CanvasPreview"
import { LeftSidebar } from "@/components/editor/LeftSidebar"
import { RightPanel } from "@/components/editor/RightPanel"
import { TopEditorBar } from "@/components/editor/TopEditorBar"
import { getInventoryProducts } from "@/lib/inventory-store"
import { createDemoFlyer, sampleProducts } from "@/lib/sample-data"
import { getTemplateBySlug } from "@/lib/sample-templates"
import { getStoreProfile } from "@/lib/store-profile"
import { useEditorStore } from "@/lib/editor-store"
import type { FlyerZones, Product, ProductState } from "@/lib/types"

function localStorageKey(flyerId: string) {
  return `shelfsnap_flyer_zones_v1:${flyerId}`
}

function productStatesKey(flyerId: string) {
  return `shelfsnap_flyer_product_states_v1:${flyerId}`
}

function cloneZones(zones: FlyerZones): FlyerZones {
  return JSON.parse(JSON.stringify(zones)) as FlyerZones
}

function productsFromZones(zones: FlyerZones, inventoryProducts: Product[]): Product[] {
  const ids = zones.productGrid.productIds.length ? zones.productGrid.productIds : sampleProducts.slice(0, zones.productGrid.productCount).map((product) => product.id)
  const ordered = ids.map((id) => inventoryProducts.find((product) => product.id === id)).filter((product): product is Product => Boolean(product))
  return ordered.length ? ordered : inventoryProducts.slice(0, zones.productGrid.productCount)
}

function withBilingualDefaults(zones: FlyerZones, templateSlug: string): FlyerZones {
  return {
    ...zones,
    language: zones.language ?? getStoreProfile().default_language ?? "en",
    copyOverrides: zones.copyOverrides ?? {},
    templateSlug: zones.templateSlug ?? templateSlug,
  }
}

function readStoredProductStates(flyerId: string, fallback: ProductState[]) {
  if (typeof window === "undefined") return fallback
  try {
    const stored = localStorage.getItem(productStatesKey(flyerId))
    return stored ? (JSON.parse(stored) as ProductState[]) : fallback
  } catch {
    return fallback
  }
}

function normalizeZones(flyerId: string): { title: string; zones: FlyerZones; products: Product[]; productStates: ProductState[] } {
  const flyer = createDemoFlyer(flyerId === "demo-flyer" ? "weekend-big-deals" : flyerId, flyerId)
  const template = getTemplateBySlug(flyer.template_slug)
  const inventoryProducts = getInventoryProducts(sampleProducts)
  const baseZones = cloneZones(flyer.zones ?? template?.defaultZones ?? getTemplateBySlug("weekend-big-deals")!.defaultZones)
  const productIds = flyer.product_states.map((state) => state.productId)
  const productStates = readStoredProductStates(flyerId, flyer.product_states)
  const zones = withBilingualDefaults({
    ...baseZones,
    productGrid: {
      ...baseZones.productGrid,
      productIds,
      productCount: productIds.length,
    },
  }, flyer.template_slug)

  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem(localStorageKey(flyerId))
      if (stored) {
        const parsed = withBilingualDefaults(JSON.parse(stored) as FlyerZones, flyer.template_slug)
        return { title: flyer.title, zones: parsed, products: productsFromZones(parsed, inventoryProducts), productStates }
      }
    } catch {
      return { title: flyer.title, zones, products: productsFromZones(zones, inventoryProducts), productStates }
    }
  }

  return { title: flyer.title, zones, products: productsFromZones(zones, inventoryProducts), productStates }
}

export function FlyerEditorShell({ flyerId }: { flyerId: string }) {
  const initial = useMemo(() => normalizeZones(flyerId), [flyerId])
  const [title, setTitle] = useState(initial.title)
  const [ready, setReady] = useState(false)
  const init = useEditorStore((state) => state.init)
  const setProducts = useEditorStore((state) => state.setProducts)

  useEffect(() => {
    function hydrate() {
      const next = normalizeZones(flyerId)
      setTitle(next.title)
      init(flyerId, next.zones, next.productStates)
      setProducts(next.products)
      setReady(true)
    }

    hydrate()
    window.addEventListener("inventory-products-changed", hydrate)
    window.addEventListener("storage", hydrate)
    return () => {
      window.removeEventListener("inventory-products-changed", hydrate)
      window.removeEventListener("storage", hydrate)
    }
  }, [flyerId, init, setProducts])

  if (!ready) {
    return <div className="grid h-[calc(100vh-64px)] place-items-center bg-slate-100 text-sm font-semibold text-muted-foreground">Loading flyer editor...</div>
  }

  return (
    <div className="flex h-[calc(100vh-64px)] min-h-0 flex-col bg-slate-100">
      <TopEditorBar title={title} onTitleChange={setTitle} />
      <div className="grid min-h-0 flex-1 lg:grid-cols-[72px_minmax(0,1fr)_320px]">
        <LeftSidebar className="hidden lg:flex" />
        <main className="min-w-0 overflow-hidden">
          <CanvasPreview />
        </main>
        <RightPanel className="hidden lg:block" />
        <LeftSidebar variant="bar" className="lg:hidden" />
      </div>
    </div>
  )
}
