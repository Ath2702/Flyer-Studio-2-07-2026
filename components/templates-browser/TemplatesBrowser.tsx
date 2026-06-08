"use client"

import { useEffect, useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Loader2, Search, Sparkles, X } from "lucide-react"
import { toast } from "sonner"

import { CategoryFilter } from "@/components/templates-browser/CategoryFilter"
import { TemplateCard } from "@/components/templates-browser/TemplateCard"
import { TabsHeader, type TemplatesTab } from "@/components/templates-browser/TabsHeader"
import { Alert, AlertAction, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { sampleFlyers } from "@/lib/sample-data"
import { AI_TEMPLATES_KEY, getAllTemplates } from "@/lib/sample-templates"
import { useStoreProfile } from "@/lib/store-profile"

const categoryMap: Record<string, string> = {
  New: "new",
  "Best Picks": "best-picks",
  Festival: "festival",
  "Weekend Offer": "weekend-offer",
  "Combo Offer": "combo-offer",
  "Limited Time": "limited-time",
  Trending: "trending",
}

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
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === "undefined") return false
    return localStorage.getItem("shelfsnap_store_setup_banner_dismissed") === "1"
  })

  if (dismissed || profile.address.trim()) return null

  return (
    <Alert className="mb-5 border-yellow-200 bg-yellow-50 text-yellow-950">
      <AlertDescription className="flex flex-col gap-3 text-yellow-900 sm:flex-row sm:items-center sm:justify-between">
        <span className="font-semibold">Add your store info first - flyers auto-fill your logo, address, and contact.</span>
        <Button type="button" size="sm" onClick={() => router.push("/store")}>
          Set up store
        </Button>
      </AlertDescription>
      <AlertAction>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="Dismiss store setup banner"
          onClick={() => {
            localStorage.setItem("shelfsnap_store_setup_banner_dismissed", "1")
            setDismissed(true)
          }}
        >
          <X aria-hidden />
        </Button>
      </AlertAction>
    </Alert>
  )
}

export function TemplatesBrowser() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("All")
  const [languageFilter, setLanguageFilter] = useState<"all" | "en" | "mr">("all")
  const [templates, setTemplates] = useState(() => getAllTemplates())
  const activeTab = normalizeTab(searchParams.get("tab"))

  useEffect(() => {
    const refreshTemplates = () => setTemplates(getAllTemplates())

    refreshTemplates()
    window.addEventListener("templates-changed", refreshTemplates)
    window.addEventListener("storage", refreshTemplates)
    return () => {
      window.removeEventListener("templates-changed", refreshTemplates)
      window.removeEventListener("storage", refreshTemplates)
    }
  }, [])

  const filtered = useMemo(() => {
    return templates.filter((template) => {
      const categoryKey = categoryMap[category]
      const matchesCategory = category === "All" || category === "Supermarket" || template.category === categoryKey || template.tags.includes(categoryKey)
      const matchesQuery = `${template.name} ${template.description} ${template.tags.join(" ")}`.toLowerCase().includes(query.toLowerCase())
      const supportedLanguages = template.supportedLanguages ?? ["en"]
      const matchesLanguage = languageFilter === "all" || supportedLanguages.includes(languageFilter)
      return matchesCategory && matchesQuery && matchesLanguage
    })
  }, [category, languageFilter, query, templates])

  function setTab(tab: TemplatesTab) {
    const params = new URLSearchParams(searchParams.toString())
    params.set("tab", tab)
    router.replace(`${pathname}?${params.toString()}`)
  }

  return (
    <div>
      <TabsHeader activeTab={activeTab} onChange={setTab} />

      {activeTab === "templates" ? (
        <>
          <StoreSetupBanner />
          <AiTemplateGenerator />
          <div className="mx-auto mb-5 flex max-w-xl items-center gap-2 rounded-[8px] border bg-background px-3">
            <Search className="size-4 text-muted-foreground" />
            <Input className="border-0 shadow-none focus-visible:ring-0" placeholder="Search templates..." value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CategoryFilter active={category} onChange={setCategory} />
            <label className="flex items-center gap-2 text-sm font-semibold">
              Language
              <select
                className="h-9 rounded-[8px] border bg-background px-3 text-sm"
                value={languageFilter}
                onChange={(event) => setLanguageFilter(event.target.value as "all" | "en" | "mr")}
              >
                <option value="all">All</option>
                <option value="en">English</option>
                <option value="mr">Marathi</option>
              </select>
            </label>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {filtered.map((template) => (
              <TemplateCard key={template.slug} template={template} />
            ))}
          </div>
        </>
      ) : null}

      {activeTab === "flyers" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {sampleFlyers.map((flyer) => (
            <Card key={flyer.id}>
              <CardContent className="p-4">
                <div className="aspect-video rounded-[8px] bg-gradient-to-br from-black to-[#ff3038]" />
                <div className="mt-3 font-semibold">{flyer.title}</div>
                <Badge className="mt-2">{flyer.status}</Badge>
                <div className="mt-3 flex gap-2">
                  <Button size="sm">Edit</Button>
                  <Button size="sm" variant="outline">Duplicate</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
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
