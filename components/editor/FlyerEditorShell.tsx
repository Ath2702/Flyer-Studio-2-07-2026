"use client"

import { useEffect, useRef, useState } from "react"

import { CanvasPreview } from "@/components/editor/CanvasPreview"
import { LeftSidebar } from "@/components/editor/LeftSidebar"
import { RightPanel } from "@/components/editor/RightPanel"
import { StudioLoadingVisual } from "@/components/editor/StudioLoadingVisual"
import { TopEditorBar } from "@/components/editor/TopEditorBar"
import { loadFlyerFromSupabase, looksLikeFlyerUuid } from "@/lib/flyer-db"
import { getInventoryProducts } from "@/lib/inventory-store"
import { loadBasketIntoEditor } from "@/lib/load-basket-into-editor"
import { createDemoFlyer, sampleProducts } from "@/lib/sample-data"
import { getTemplateBySlug } from "@/lib/sample-templates"
import { getStoreProfile } from "@/lib/store-profile"
import { useEditorStore } from "@/lib/editor-store"
import type { BasketSummary } from "@/lib/baskets"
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
  const [title, setTitle] = useState("Loading flyer")
  const [ready, setReady] = useState(false)
  const loadTimerStarted = useRef(false)
  const loadTimerEnded = useRef(false)
  const basketLoadedRef = useRef(false)
  const init = useEditorStore((state) => state.init)
  const setProducts = useEditorStore((state) => state.setProducts)
  const setProductStates = useEditorStore((state) => state.setProductStates)
  const updateZones = useEditorStore((state) => state.updateZones)

  useEffect(() => {
    const shouldLogLoad = process.env.NODE_ENV === "development"
    if (shouldLogLoad && !loadTimerStarted.current) {
      console.time("studio-load")
      loadTimerStarted.current = true
    }

    function finishLoadTiming() {
      if (shouldLogLoad && loadTimerStarted.current && !loadTimerEnded.current) {
        console.timeEnd("studio-load")
        loadTimerEnded.current = true
      }
    }

    function hydrate() {
      const next = normalizeZones(flyerId)
      setTitle(next.title)
      init(flyerId, next.zones, next.productStates)
      setProducts(next.products)
      setReady(true)
      finishLoadTiming()
    }

    async function hydrateFromRemote() {
      if (!looksLikeFlyerUuid(flyerId)) return
      try {
        const remote = await loadFlyerFromSupabase(flyerId)
        if (!remote?.zones || !remote.zones.productGrid) return

        const inventoryProducts = getInventoryProducts(sampleProducts)
        const remoteZones = remote.zones
        if (remote.title) setTitle(remote.title)
        init(flyerId, remoteZones, remote.productStates)
        setProducts(productsFromZones(remoteZones, inventoryProducts))
      } catch {
        // Remote hydration is best-effort; local data already populated.
      }
    }

    async function autoLoadBasketFromQuery() {
      if (basketLoadedRef.current || typeof window === "undefined") return
      const params = new URLSearchParams(window.location.search)
      const basketId = params.get("basketId")
      if (!basketId) return
      basketLoadedRef.current = true
      try {
        const summary = {
          id: basketId,
          name: "Basket",
          item_count: 0,
          item_image_urls: [],
          created_at: new Date().toISOString(),
          store_id: "",
          preview_image_url: null,
        } as unknown as BasketSummary
        await loadBasketIntoEditor(summary, { setProducts, setProductStates, updateZones })
      } finally {
        params.delete("basketId")
        const nextQuery = params.toString()
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash}`
        window.history.replaceState(window.history.state, "", nextUrl)
      }
    }

    hydrate()
    void hydrateFromRemote()
    void autoLoadBasketFromQuery()
    window.addEventListener("inventory-products-changed", hydrate)
    window.addEventListener("storage", hydrate)
    return () => {
      window.removeEventListener("inventory-products-changed", hydrate)
      window.removeEventListener("storage", hydrate)
    }
  }, [flyerId, init, setProducts, setProductStates, updateZones])

  if (!ready) {
    return <StudioLoadingVisual />
  }

  return (
    <div className="flex h-[calc(100dvh-64px)] min-h-0 flex-col bg-[#eef0f3] md:h-dvh">
      <TopEditorBar title={title} onTitleChange={setTitle} />
      <div className="grid min-h-0 flex-1 lg:grid-cols-[72px_minmax(0,1fr)_clamp(340px,24vw,400px)]">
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
