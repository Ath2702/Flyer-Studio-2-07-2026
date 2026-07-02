"use client"

import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { CanvasPreview } from "@/components/editor/CanvasPreview"
import { HeroImageUrlProvider } from "@/components/editor/controls/HeroImagePickerContext"
import { HeroPaletteAutoSync } from "@/components/editor/HeroPaletteAutoSync"
import { LeftSidebar } from "@/components/editor/LeftSidebar"
import { QuickPaletteBar } from "@/components/editor/QuickPaletteBar"
import { RightPanel } from "@/components/editor/RightPanel"
import { StudioLoadingVisual } from "@/components/editor/StudioLoadingVisual"
import { TopEditorBar } from "@/components/editor/TopEditorBar"
import { aiLabBasketItemToProduct } from "@/lib/ai-lab/assemble-flyer"
import { useAccountAccess } from "@/lib/billing/account-access"
import { readAILabStudioHandoff, type AILabStudioPayload } from "@/lib/ai-lab/studio-handoff"
import { loadFlyerFromSupabase, looksLikeFlyerUuid } from "@/lib/flyer-db"
import { getInventoryProducts } from "@/lib/inventory-store"
import { loadBasketIntoEditor } from "@/lib/load-basket-into-editor"
import { createDemoFlyer, sampleProducts } from "@/lib/sample-data"
import { getTemplateBySlug, readCachedSupabaseTemplateHeroUrl } from "@/lib/sample-templates"
import { fetchSupabaseTemplates } from "@/lib/supabase-templates"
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

function isCurrentFlyerStorageEvent(flyerId: string, key: string | null) {
  return key === localStorageKey(flyerId) || key === productStatesKey(flyerId)
}

function aiLabFlyerKey(flyerId: string) {
  return `ai_lab_flyer_${flyerId}`
}

function aiLabProductsKey(flyerId: string) {
  return `ai_lab_products_${flyerId}`
}

function cloneZones(zones: FlyerZones): FlyerZones {
  return JSON.parse(JSON.stringify(zones)) as FlyerZones
}

function productFromState(state: ProductState, index: number): Product {
  const override = state.override ?? {}
  const salePrice = Number(override.sale_price ?? 0)
  const regularPrice = override.regular_price === null || override.regular_price === undefined ? null : Number(override.regular_price)

  return {
    id: state.productId,
    name: override.name ?? state.productId,
    sale_price: Number.isFinite(salePrice) ? salePrice : 0,
    regular_price: Number.isFinite(regularPrice) ? regularPrice : null,
    unit: override.unit ?? null,
    image_url: override.custom_image_url ?? override.image_url ?? state.custom_image_url ?? state.image_url ?? null,
    image_source: "custom-upload",
    updated_at: new Date(Date.now() - index * 1000).toISOString(),
  }
}

function productsFromZones(zones: FlyerZones, inventoryProducts: Product[], productStates: ProductState[] = []): Product[] {
  const stateById = new Map(productStates.map((state) => [state.productId, state]))
  const ids = zones.productGrid.productIds.length
    ? zones.productGrid.productIds
    : productStates.length
      ? productStates.map((state) => state.productId)
      : sampleProducts.slice(0, zones.productGrid.productCount).map((product) => product.id)
  const ordered = ids
    .filter(Boolean)
    .map((id, index) => inventoryProducts.find((product) => product.id === id) ?? (stateById.get(id) ? productFromState(stateById.get(id)!, index) : null))
    .filter((product): product is Product => Boolean(product))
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

function isTemplateManagedHeroUrl(url: string | null | undefined): boolean {
  if (!url) return false
  return url.startsWith("/templates/hero/") || url.includes("/storage/v1/object/public/header-images/") || url.includes("image.pollinations.ai/prompt/")
}

function reconcileTemplateHeroImage(zones: FlyerZones, templateHeroUrl: string | null | undefined): FlyerZones {
  const currentHeroUrl = zones.hero.backgroundImage
  if (!templateHeroUrl || currentHeroUrl === templateHeroUrl) return zones
  if (!currentHeroUrl) {
    return {
      ...zones,
      hero: {
        ...zones.hero,
        backgroundImage: templateHeroUrl,
      },
    }
  }
  if (!isTemplateManagedHeroUrl(currentHeroUrl)) return zones

  return {
    ...zones,
    hero: {
      ...zones.hero,
      backgroundImage: templateHeroUrl,
    },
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

function hasStoredLocalDraft(flyerId: string) {
  if (typeof window === "undefined") return false
  try {
    return Boolean(localStorage.getItem(localStorageKey(flyerId)) || localStorage.getItem(productStatesKey(flyerId)))
  } catch {
    return false
  }
}

function readStoredDraftUpdatedAt(flyerId: string) {
  if (typeof window === "undefined") return null
  try {
    const raw = localStorage.getItem(`shelfsnap_flyer_metadata_v1:${flyerId}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { updated_at?: string | null }
    return parsed.updated_at ?? null
  } catch {
    return null
  }
}

function localDraftShouldWin(
  flyerId: string,
  remote: { productStates: ProductState[]; updated_at: string | null }
) {
  const localProductStates = readStoredProductStates(flyerId, [])
  if (!localProductStates.length) return false
  if (!remote.productStates.length) return true

  const localUpdated = Date.parse(readStoredDraftUpdatedAt(flyerId) ?? "")
  const remoteUpdated = Date.parse(remote.updated_at ?? "")
  return Number.isFinite(localUpdated) && (!Number.isFinite(remoteUpdated) || localUpdated > remoteUpdated)
}

function persistAILabStudioPayload(flyerId: string, payload: AILabStudioPayload) {
  if (typeof window === "undefined" || typeof flyerId !== "string" || !flyerId.startsWith("ai-")) return
  const products = payload.products ?? payload.basket?.items.slice(0, 15).map(aiLabBasketItemToProduct) ?? []
  try {
    localStorage.setItem(localStorageKey(flyerId), JSON.stringify(payload.zones))
    localStorage.setItem(productStatesKey(flyerId), JSON.stringify(payload.productStates))
    localStorage.setItem(aiLabProductsKey(flyerId), JSON.stringify(products))
  } catch {
    // Local storage can be unavailable; the in-memory session handoff still works.
  }
}

function readCachedAILabStudioPayload(flyerId: string): AILabStudioPayload | null {
  if (typeof window === "undefined" || typeof flyerId !== "string" || !flyerId.startsWith("ai-")) return null
  try {
    const zonesRaw = localStorage.getItem(localStorageKey(flyerId))
    const statesRaw = localStorage.getItem(productStatesKey(flyerId))
    if (!zonesRaw || !statesRaw) return null
    const productsRaw = localStorage.getItem(aiLabProductsKey(flyerId))
    return {
      zones: JSON.parse(zonesRaw) as FlyerZones,
      productStates: JSON.parse(statesRaw) as ProductState[],
      products: productsRaw ? (JSON.parse(productsRaw) as Product[]) : [],
    }
  } catch {
    return null
  }
}

async function readAILabStudioPayload(flyerId: string): Promise<AILabStudioPayload | null> {
  if (typeof window === "undefined" || typeof flyerId !== "string" || !flyerId.startsWith("ai-")) return null
  const cachedPayload = readCachedAILabStudioPayload(flyerId)
  if (cachedPayload?.zones && Array.isArray(cachedPayload.productStates)) {
    try {
      sessionStorage.removeItem(aiLabFlyerKey(flyerId))
    } catch {
      // Session cleanup is best-effort; cached local edits still win.
    }
    return cachedPayload
  }

  const indexedPayload = await readAILabStudioHandoff(flyerId).catch(() => null)
  if (indexedPayload?.zones && Array.isArray(indexedPayload.productStates)) return indexedPayload

  const key = aiLabFlyerKey(flyerId)
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as AILabStudioPayload
    sessionStorage.removeItem(key)
    return parsed?.zones && Array.isArray(parsed.productStates) ? parsed : null
  } catch {
    sessionStorage.removeItem(key)
    return null
  }
}

function normalizeZones(flyerId: string, ignoreLocalStorage = false): { title: string; zones: FlyerZones; products: Product[]; productStates: ProductState[] } {
  const flyer = createDemoFlyer(flyerId === "demo-flyer" ? "weekend-big-deals" : flyerId, flyerId)
  const template = getTemplateBySlug(flyer.template_slug)
  const selectedTemplateHeroUrl = readCachedSupabaseTemplateHeroUrl(flyer.template_slug) ?? template?.defaultZones.hero.backgroundImage ?? flyer.header_image_url
  const inventoryProducts = getInventoryProducts(sampleProducts)
  const baseZones = cloneZones(flyer.zones ?? template?.defaultZones ?? getTemplateBySlug("weekend-big-deals")!.defaultZones)
  const productStates = ignoreLocalStorage ? flyer.product_states : readStoredProductStates(flyerId, flyer.product_states)
  const productIds = productStates.map((state) => state.productId)
  const zones = reconcileTemplateHeroImage(withBilingualDefaults({
    ...baseZones,
    productGrid: {
      ...baseZones.productGrid,
      productIds,
      productCount: productIds.length,
    },
  }, flyer.template_slug), selectedTemplateHeroUrl)

  if (typeof window !== "undefined" && !ignoreLocalStorage) {
    try {
      const stored = localStorage.getItem(localStorageKey(flyerId))
      if (stored) {
        const parsed = withBilingualDefaults(JSON.parse(stored) as FlyerZones, flyer.template_slug)
        const reconciled = reconcileTemplateHeroImage(parsed, selectedTemplateHeroUrl)
        return { title: flyer.title, zones: reconciled, products: productsFromZones(reconciled, inventoryProducts, productStates), productStates }
      }
    } catch {
      return { title: flyer.title, zones, products: productsFromZones(zones, inventoryProducts, productStates), productStates }
    }
  }

  return { title: flyer.title, zones, products: productsFromZones(zones, inventoryProducts, productStates), productStates }
}

// Templates / demo (non-UUID ids) are starting points, not documents — they
// always open fresh from the template. Only real saved flyers (UUIDs in "My
// Flyers") resume a persisted local draft.
function shouldOpenTemplateFresh(flyerId: string, forceRefresh: boolean) {
  return forceRefresh || !looksLikeFlyerUuid(flyerId)
}

export const __flyerEditorShellTestUtils = {
  reconcileTemplateHeroImage,
  readCachedSupabaseTemplateHeroUrl,
  persistAILabStudioPayload,
  readCachedAILabStudioPayload,
  readAILabStudioPayload,
  hasStoredLocalDraft,
  isCurrentFlyerStorageEvent,
  shouldOpenTemplateFresh,
  normalizeZones,
}

export function FlyerEditorShell({ flyerId }: { flyerId: string }) {
  const [title, setTitle] = useState("Loading flyer")
  const [ready, setReady] = useState(false)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [externalUpdateAvailable, setExternalUpdateAvailable] = useState(false)
  const loadTimerStarted = useRef(false)
  const loadTimerEnded = useRef(false)
  const basketLoadedRef = useRef(false)
  // Once an AI Lab payload has loaded for an `ai-` flyer, never let a later hydrate
  // (e.g. fired by "templates-changed" once Supabase templates load, or StrictMode's
  // double-invoke) clobber it with the default weekend-big-deals demo after the one-shot
  // sessionStorage payload has been consumed. Intentionally NOT reset across re-renders.
  const aiPayloadLoadedRef = useRef(false)
  // For UUID flyers with no local draft, we keep the loading screen visible
  // until hydrateFromRemote arrives — otherwise the editor briefly renders the
  // wrong demo flyer (templateDefinitions[0]) before swapping in the real one,
  // causing a "flash of wrong flyer" on every open. This timer is the safety
  // fallback: if remote hydration hangs past 2 s, fall back to the demo so the
  // user is never stuck on a spinner.
  const remoteHydrateFallbackRef = useRef<number | null>(null)
  const init = useEditorStore((state) => state.init)
  const setProducts = useEditorStore((state) => state.setProducts)
  const setProductStates = useEditorStore((state) => state.setProductStates)
  const updateZones = useEditorStore((state) => state.updateZones)
  // Exposed to <ColorField> via <HeroImageUrlProvider> so the "pick from hero"
  // button can sample colors from whatever hero image is currently on the flyer.
  const heroImageUrlForPicker = useEditorStore((state) => state.zones?.hero?.backgroundImage ?? null)
  const { access } = useAccountAccess()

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

    async function hydrate(forceRefresh = false) {
      const sessionPayload = await readAILabStudioPayload(flyerId)
      if (sessionPayload) persistAILabStudioPayload(flyerId, sessionPayload)
      const aiPayload = sessionPayload ?? readCachedAILabStudioPayload(flyerId)
      if (aiPayload) {
        aiPayloadLoadedRef.current = true
        const products = aiPayload.products ?? aiPayload.basket?.items.slice(0, 15).map(aiLabBasketItemToProduct) ?? []
        const nextTitle = aiPayload.session?.result.offer_headline ?? "AI Lab Flyer"
        setTitle(nextTitle)
        init(flyerId, aiPayload.zones, aiPayload.productStates, nextTitle)
        setProducts(products)
        setReady(true)
        toast.success("AI flyer loaded - make it yours!")
        finishLoadTiming()
        return
      }

      // Guard: an `ai-` flyer that already loaded must NOT fall back to the default demo
      // when a re-hydrate finds the consumed one-shot payload gone. Keep the in-memory
      // AI flyer (it still lives in the Zustand store from the first load).
      if (typeof flyerId === "string" && flyerId.startsWith("ai-") && aiPayloadLoadedRef.current) {
        setReady(true)
        finishLoadTiming()
        return
      }

      // Templates / demo open fresh; only real saved flyers resume a draft. This
      // stops a template from re-opening a previous editing session's edits (e.g.
      // after a browser/laptop restart) when the create-flyer call fell back to
      // the slug route.
      const next = normalizeZones(flyerId, shouldOpenTemplateFresh(flyerId, forceRefresh))

      // Flash-of-wrong-flyer fix: for UUID flyers with no local draft, the
      // normalized zones come from templateDefinitions[0] (an arbitrary demo
      // template), NOT the saved flyer — showing them produces a visible flash
      // before hydrateFromRemote loads the real flyer. Stay on the loading
      // screen until remote arrives; if it takes >2 s, fall back to the demo
      // so the user is never stuck on a spinner.
      const isUuidWithoutLocalDraft = looksLikeFlyerUuid(flyerId) && !hasStoredLocalDraft(flyerId)
      if (isUuidWithoutLocalDraft) {
        if (remoteHydrateFallbackRef.current !== null) {
          window.clearTimeout(remoteHydrateFallbackRef.current)
        }
        remoteHydrateFallbackRef.current = window.setTimeout(() => {
          setTitle(next.title)
          init(flyerId, next.zones, next.productStates, next.title)
          setProducts(next.products)
          setReady(true)
          finishLoadTiming()
          remoteHydrateFallbackRef.current = null
        }, 2000)
        return
      }

      setTitle(next.title)
      init(flyerId, next.zones, next.productStates, next.title)
      setProducts(next.products)
      setReady(true)
      finishLoadTiming()
    }

    async function hydrateFromRemote() {
      if (!looksLikeFlyerUuid(flyerId)) return
      try {
        const remote = await loadFlyerFromSupabase(flyerId)
        if (!remote?.zones || !remote.zones.productGrid) return
        if (localDraftShouldWin(flyerId, remote)) return

        // Remote arrived in time — cancel the demo-fallback safety timer so we
        // don't briefly clobber the real flyer with the demo content.
        if (remoteHydrateFallbackRef.current !== null) {
          window.clearTimeout(remoteHydrateFallbackRef.current)
          remoteHydrateFallbackRef.current = null
        }

        const inventoryProducts = getInventoryProducts(sampleProducts)
        const remoteZones = remote.zones
        const nextTitle = remote.title ?? remoteZones.hero.headline
        if (remote.title) setTitle(remote.title)
        init(flyerId, remoteZones, remote.productStates, nextTitle)
        setProducts(productsFromZones(remoteZones, inventoryProducts, remote.productStates))
        setReady(true)
        finishLoadTiming()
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

    function refreshTemplateDraft() {
      if (looksLikeFlyerUuid(flyerId)) return
      if (useEditorStore.getState().isDirty || hasStoredLocalDraft(flyerId)) return
      void hydrate(true)
    }

    function handleStorage(event: StorageEvent) {
      if (!isCurrentFlyerStorageEvent(flyerId, event.key)) return
      setExternalUpdateAvailable(true)
    }

    window.addEventListener("inventory-products-changed", refreshTemplateDraft)
    window.addEventListener("storage", handleStorage)
    window.addEventListener("templates-changed", refreshTemplateDraft)
    void hydrate()
    void hydrateFromRemote()
    void autoLoadBasketFromQuery()
    // Ensure the Supabase template catalog (incl. hero_image_url) is loaded so a
    // freshly opened template renders its Supabase hero; re-hydrate when it arrives.
    void fetchSupabaseTemplates().then(() => {
      if (!looksLikeFlyerUuid(flyerId) && !useEditorStore.getState().isDirty && !hasStoredLocalDraft(flyerId)) void hydrate(true)
    })
    return () => {
      window.removeEventListener("inventory-products-changed", refreshTemplateDraft)
      window.removeEventListener("storage", handleStorage)
      window.removeEventListener("templates-changed", refreshTemplateDraft)
      if (remoteHydrateFallbackRef.current !== null) {
        window.clearTimeout(remoteHydrateFallbackRef.current)
        remoteHydrateFallbackRef.current = null
      }
    }
  }, [flyerId, init, reloadVersion, setProducts, setProductStates, updateZones])

  if (!ready) {
    return <StudioLoadingVisual />
  }

  return (
    <HeroImageUrlProvider url={heroImageUrlForPicker}>
    <div data-testid="studio-shell" className="relative flex h-[calc(100dvh-64px)] min-h-0 flex-col bg-muted/40 md:h-dvh">
      <HeroPaletteAutoSync flyerId={flyerId} />
      <TopEditorBar title={title} onTitleChange={setTitle} />
      {externalUpdateAvailable ? (
        <div className="editor-chrome flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-950">
          <span className="font-semibold">This flyer was updated in another tab. Reload?</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="rounded-md bg-amber-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-800"
              onClick={() => {
                setExternalUpdateAvailable(false)
                useEditorStore.setState({ isDirty: false, saveStatus: "saved" })
                setReloadVersion((value) => value + 1)
              }}
            >
              Reload
            </button>
            <button
              type="button"
              className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-100"
              onClick={() => setExternalUpdateAvailable(false)}
            >
              Keep editing
            </button>
          </div>
        </div>
      ) : null}
      <div
        data-testid="studio-layout-grid"
        // Tablet portrait (768-1023 px, iPad portrait): 2-column grid with the
        // right panel visible at a tighter clamp so the editor is actually
        // usable on tablet. Below 768 px the right panel stays hidden and the
        // bottom-bar tools cover mobile.
        // Desktop (≥ 1024 px): full 3-column rail + canvas + right panel.
        className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1fr)_clamp(300px,32vw,360px)] lg:grid-cols-[72px_minmax(0,1fr)_clamp(340px,24vw,400px)]"
      >
        <LeftSidebar className="hidden lg:flex" />
        <main data-testid="studio-canvas-main" className="relative min-h-0 min-w-0 overflow-hidden">
          <CanvasPreview />
          <QuickPaletteBar />
        </main>
        <RightPanel className="hidden md:block" />
        <LeftSidebar variant="bar" className="lg:hidden" />
      </div>
      {access && !access.canUseEditor ? (
        <div className="absolute inset-0 z-50 grid place-items-center bg-background/85 px-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-lg border bg-background p-5 text-center shadow-xl">
            <h2 className="text-xl font-black">Please upgrade your plan to edit flyers</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {access.message ?? "Your current account access does not include editor access."}
            </p>
            <a href="/billing" className="mt-4 inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90">
              View plans
            </a>
          </div>
        </div>
      ) : null}
    </div>
    </HeroImageUrlProvider>
  )
}
