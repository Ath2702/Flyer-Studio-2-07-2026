"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Loader2, Search, Sparkles, Store } from "lucide-react"
import { toast } from "sonner"

import { CompactTemplateFilters } from "@/components/templates-browser/CategoryFilter"
import { TemplateCard } from "@/components/templates-browser/TemplateCard"
import { TabsHeader, type TemplatesTab } from "@/components/templates-browser/TabsHeader"
import { MyFlyersView } from "@/components/flyers/MyFlyersView"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { isStoreProfileComplete } from "@/lib/is-store-profile-complete"
import { AI_TEMPLATES_KEY, getTemplates, getTemplateVisibilityDiagnostics, type TemplateLanguageFilter } from "@/lib/sample-templates"
import { fetchSupabaseTemplates } from "@/lib/supabase-templates"
import { loadTemplatesViewState, saveTemplatesViewState } from "@/lib/templates-scroll"
import { fetchAccountAccess } from "@/lib/billing/account-access"
import { useStoreProfile } from "@/lib/store-profile"
import { PRODUCT_CATEGORIES, QUICK_TEMPLATE_FILTERS } from "@/lib/template-taxonomy"

const ENABLE_AI_TEMPLATE_GENERATOR = false
const VISIBLE_CAMPAIGN_FILTERS = [
  { value: "weekend-offer", label: "Weekend" },
  { value: "daily-offer", label: "Daily" },
  { value: "festival-offer", label: "Festival" },
  { value: "flash-sale", label: "Flash Sale" },
  { value: "special-offer", label: "Special" },
] as const
const MORE_CAMPAIGN_FILTERS = [
  { value: "sunday-offer", label: "Sunday Offer" },
  { value: "weekly-offer", label: "Weekly Offer" },
  { value: "monthly-stock-up", label: "Monthly Stock-Up" },
  { value: "seasonal-offer", label: "Seasonal Offer" },
  { value: "special-day-offer", label: "Special Day Offer" },
] as const
const PRODUCT_FILTERS = PRODUCT_CATEGORIES.filter((category) => category.value !== "general-grocery").map((category) => ({
  value: category.value,
  label: category.shortLabel,
}))
const TEMPLATE_BATCH_SIZE = 20

function normalizeTab(value: string | null): TemplatesTab {
  if (value === "flyers") return "flyers"
  if (value === "shelf-tags") return "shelf-tags"
  return "templates"
}

function AiTemplateGenerator() {
  const router = useRouter()
  const [theme, setTheme] = useState("")
  const [includeMarathi, setIncludeMarathi] = useState(false)
  const [loading, setLoading] = useState(false)

  async function generate() {
    if (!theme.trim()) return

    setLoading(true)
    try {
      const res = await fetch("/api/generate-template", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme, productSlots: 6, targetLanguages: includeMarathi ? ["en", "mr"] : ["en"] }),
      })
      const blueprint = await res.json()

      if (!res.ok) {
        if (blueprint.setupPath) {
          toast.error(blueprint.message ?? blueprint.error ?? "Gemini setup required", {
            action: {
              label: "Open store",
              onClick: () => router.push(blueprint.setupPath),
            },
          })
        } else {
          toast.error(blueprint.error ?? "Generation failed")
        }
        return
      }

      const saved = JSON.parse(localStorage.getItem(AI_TEMPLATES_KEY) ?? "[]")
      saved.unshift({ ...blueprint, is_ai: true })
      localStorage.setItem(AI_TEMPLATES_KEY, JSON.stringify(saved))
      window.dispatchEvent(new Event("templates-changed"))
      toast.success(`Created "${blueprint.name}"`)
      setTheme("")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Generation failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mb-6 rounded-lg border bg-card p-5 text-card-foreground shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-bold">
            <Sparkles aria-hidden />
            Generate a new template with AI
          </div>
          <p className="mt-1 text-sm text-muted-foreground">Type a theme and create matching copy, colors, and hero artwork in seconds.</p>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row lg:max-w-2xl">
          <Input
            value={theme}
            onChange={(event) => setTheme(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") generate()
            }}
            placeholder='e.g. "Diwali Mega Sale", "Eid Special", "IPL Match Day"'
            disabled={loading}
          />
          <Button type="button" onClick={generate} disabled={loading || !theme.trim()} className="sm:w-32">
            {loading ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
            {loading ? "Generating" : "Generate"}
          </Button>
        </div>
      </div>
      <label className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground">
        <input type="checkbox" checked={includeMarathi} onChange={(event) => setIncludeMarathi(event.target.checked)} />
        Include Marathi copy
      </label>
      <div className="mt-2 text-xs text-muted-foreground">Powered by Gemini. Hero artwork by Pollinations.</div>
    </div>
  )
}

function StoreSetupBanner() {
  const router = useRouter()
  const profile = useStoreProfile()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setReady(true)
  }, [])

  if (!ready || isStoreProfileComplete(profile)) return null

  return (
    <div className="mb-4 flex flex-col gap-3 overflow-hidden rounded-[8px] border border-border bg-gradient-to-r from-zinc-100/80 to-white p-4 shadow-sm dark:from-zinc-900/80 dark:to-[#0a0a0a] sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary shadow-inner">
          <Store className="size-5" />
        </div>
        <div>
          <h3 className="text-base font-black text-foreground">Add your store info first</h3>
          <p className="mt-1 text-sm font-medium text-muted-foreground">Flyers will automatically fill in your logo, address, and contact details seamlessly.</p>
        </div>
      </div>
      <Button type="button" size="sm" onClick={() => router.push("/store")} className="shrink-0 rounded-full shadow-md sm:px-5">
        Set up store
      </Button>
    </div>
  )
}

export function TemplatesBrowser() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  // Saved browse view (scroll + filters) from the last time the user opened a
  // template. Read once on mount so a return visit restores the previous state;
  // a direct, fresh visit has no saved state and starts at the top with defaults.
  const savedViewRef = useRef<ReturnType<typeof loadTemplatesViewState> | null>(null)
  const [query, setQuery] = useState("")
  const [campaignType, setCampaignType] = useState<string | null>(null)
  const [productCategory, setProductCategory] = useState<string | null>(null)
  const [quickFilter, setQuickFilter] = useState<string | null>(null)
  const [languageFilter, setLanguageFilter] = useState<TemplateLanguageFilter>("en")
  const [visibleCount, setVisibleCount] = useState(TEMPLATE_BATCH_SIZE)
  const didMountVisibleReset = useRef(false)
  // Prevents the filter-change effect from resetting visibleCount during the
  // one-time saved-state restore that happens right after mount.
  const restoredFromSavedRef = useRef(false)
  // Bumped on AI-template / storage events so the memoized list re-reads localStorage.
  const [refreshKey, setRefreshKey] = useState(0)
  // `hydrated` stays false through the server render AND the first client render, so both
  // produce the same (localStorage-free) list and there is no hydration mismatch. After
  // mount it flips true, enabling the Supabase/AI (localStorage) sources.
  const [hydrated, setHydrated] = useState(false)
  const activeTab = normalizeTab(searchParams.get("tab"))

  useEffect(() => {
    const refreshTemplates = () => setRefreshKey((key) => key + 1)

    // Restore saved browse state (scroll position, filters, visible count).
    // Done here — not in useState — so server and client start from the same
    // defaults and avoid a hydration mismatch in the rendered <a> count.
    const saved = loadTemplatesViewState()
    savedViewRef.current = saved
    if (saved) {
      restoredFromSavedRef.current = true
      if (saved.query) setQuery(saved.query)
      if (saved.campaignType) setCampaignType(saved.campaignType)
      if (saved.productCategory) setProductCategory(saved.productCategory)
      if (saved.quickFilter) setQuickFilter(saved.quickFilter)
      if (saved.languageFilter) setLanguageFilter(saved.languageFilter as TemplateLanguageFilter)
      const savedCount = saved.visibleCount ?? ((saved.scrollY ?? 0) > 0 ? Number.MAX_SAFE_INTEGER : TEMPLATE_BATCH_SIZE)
      if (savedCount !== TEMPLATE_BATCH_SIZE) setVisibleCount(savedCount)
    }

    setHydrated(true)
    // Supabase templates are the source of truth when available; fetchSupabaseTemplates
    // caches them and fires "templates-changed", which re-reads the list.
    void fetchSupabaseTemplates()
    // Pre-warm the account-access cache so clicking a template card is instant.
    void fetchAccountAccess().catch(() => null)

    window.addEventListener("templates-changed", refreshTemplates)
    window.addEventListener("storage", refreshTemplates)
    return () => {
      window.removeEventListener("templates-changed", refreshTemplates)
      window.removeEventListener("storage", refreshTemplates)
    }
  }, [])

  const filtered = useMemo(() => {
    return getTemplates({
      language: languageFilter,
      campaignType: campaignType ?? undefined,
      productCategory: productCategory ?? undefined,
      quickFilter: quickFilter ?? undefined,
      search: query,
      dynamic: hydrated,
    })
    // refreshKey intentionally re-runs the read when AI/Supabase templates change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignType, productCategory, quickFilter, languageFilter, query, refreshKey, hydrated])

  useEffect(() => {
    if (!didMountVisibleReset.current) {
      didMountVisibleReset.current = true
      return
    }
    if (restoredFromSavedRef.current) {
      restoredFromSavedRef.current = false
      return
    }
    setVisibleCount(TEMPLATE_BATCH_SIZE)
  }, [campaignType, productCategory, quickFilter, languageFilter, query])

  const visibleTemplates = filtered.slice(0, visibleCount)
  const hasMoreTemplates = visibleTemplates.length < filtered.length
  const reachedEnd = filtered.length > 0 && !hasMoreTemplates
  const loadMoreRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!hasMoreTemplates) return
    const node = loadMoreRef.current
    if (!node) return

    if (typeof IntersectionObserver === "undefined") {
      setVisibleCount((count) => Math.min(filtered.length, count + TEMPLATE_BATCH_SIZE))
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setVisibleCount((count) => Math.min(filtered.length, count + TEMPLATE_BATCH_SIZE))
      },
      { rootMargin: "1600px 0px" }
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [filtered.length, hasMoreTemplates, visibleCount])

  // Snapshot scroll + filters before opening a template, so returning restores them.
  const persistView = useCallback(() => {
    saveTemplatesViewState({
      scrollY: typeof window === "undefined" ? 0 : window.scrollY,
      query,
      campaignType,
      productCategory,
      quickFilter,
      languageFilter,
      visibleCount,
      tab: activeTab,
    })
  }, [query, campaignType, productCategory, quickFilter, languageFilter, visibleCount, activeTab])

  // Restore the saved scroll position once the (possibly dynamic) template grid has
  // painted. Direct visits with no saved state are untouched and start at the top.
  const didRestoreScroll = useRef(false)
  useEffect(() => {
    const savedView = savedViewRef.current
    if (didRestoreScroll.current || !savedView || (savedView.scrollY ?? 0) <= 0 || !hydrated) return
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        window.scrollTo(0, savedView.scrollY)
        didRestoreScroll.current = true
      })
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [hydrated, filtered.length])

  const diagnostics = useMemo(() => {
    return getTemplateVisibilityDiagnostics({
      language: languageFilter,
      campaignType: campaignType ?? undefined,
      productCategory: productCategory ?? undefined,
      quickFilter: quickFilter ?? undefined,
      search: query,
      dynamic: hydrated,
    })
    // refreshKey intentionally re-runs the read when AI/Supabase templates change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignType, productCategory, quickFilter, languageFilter, query, refreshKey, hydrated])

  useEffect(() => {
    const isLocalPreview = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
    if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_DEV_PREVIEW !== "1" && !isLocalPreview) return
    ;(window as typeof window & { __templateVisibilityDiagnostics?: typeof diagnostics }).__templateVisibilityDiagnostics = diagnostics
    console.info("Template visibility diagnostics", diagnostics)
  }, [diagnostics])

  function setTab(tab: TemplatesTab) {
    const params = new URLSearchParams(searchParams.toString())
    params.set("tab", tab)
    router.replace(`${pathname}?${params.toString()}`)
  }

  return (
    <div className="animate-fade-in">
      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between xl:gap-10">
        <TabsHeader activeTab={activeTab} onChange={setTab} />
        {activeTab === "templates" ? (
          <div className="flex h-10 w-full max-w-lg items-center gap-3 rounded-full border border-border/50 bg-card/60 px-4 shadow-sm backdrop-blur-xl transition-all hover:shadow-md focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 xl:max-w-md">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <Input className="h-full border-0 bg-transparent text-sm shadow-none placeholder:text-muted-foreground focus-visible:ring-0" placeholder="Search templates..." value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
        ) : null}
      </div>

      {activeTab === "templates" ? (
        <>
          <StoreSetupBanner />
          {ENABLE_AI_TEMPLATE_GENERATOR ? <AiTemplateGenerator /> : null}
          <CompactTemplateFilters
            visibleCampaigns={VISIBLE_CAMPAIGN_FILTERS}
            moreCampaigns={MORE_CAMPAIGN_FILTERS}
            productCategories={PRODUCT_FILTERS}
            quickFilters={QUICK_TEMPLATE_FILTERS}
            campaignType={campaignType}
            productCategory={productCategory}
            quickFilter={quickFilter}
            languageFilter={languageFilter}
            onCampaignChange={setCampaignType}
            onProductCategoryChange={setProductCategory}
            onQuickFilterChange={setQuickFilter}
            onLanguageChange={(value) => setLanguageFilter(value as TemplateLanguageFilter)}
          />
          <div className="stagger-reveal mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-5">
            {visibleTemplates.map((template, index) => (
              <TemplateCard key={template.slug} template={template} priority={index < 4} onBeforeNavigate={persistView} />
            ))}
            {hasMoreTemplates ? (
              <div
                ref={loadMoreRef}
                data-testid="template-load-sentinel"
                className="col-span-full flex h-14 items-center justify-center text-muted-foreground"
                aria-live="polite"
              >
                <Loader2 className="size-4 animate-spin" aria-hidden />
                <span className="sr-only">Loading more templates</span>
              </div>
            ) : null}
            {reachedEnd ? (
              <div className="col-span-full mt-8 flex flex-col items-center justify-center pb-16 pt-4 text-center animate-rise-in">
                <div className="mb-4 h-1.5 w-16 rounded-full bg-primary/20 dark:bg-primary/10" />
                <div className="text-sm font-bold text-muted-foreground">End of Templates</div>
                <p className="mt-1 text-xs text-muted-foreground/70">You&apos;ve reached the bottom.</p>
              </div>
            ) : null}
          </div>
        </>
      ) : null}

      {activeTab === "flyers" ? (
        <MyFlyersView variant="embedded" />
      ) : null}

      {activeTab === "shelf-tags" ? (
        <Card>
          <CardContent className="flex min-h-64 flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="text-xl font-black">Shelf tags are coming soon.</div>
            <p className="text-muted-foreground">Use templates for now.</p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
