"use client"

import { useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { getAllTemplates } from "@/lib/sample-templates"
import { useEditorStore } from "@/lib/editor-store"
import { cn } from "@/lib/utils"

const categories = ["all", "festival", "weekend", "combo", "match", "monsoon", "school"] as const

export function TemplatePicker() {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState<(typeof categories)[number]>("all")
  const zones = useEditorStore((state) => state.zones)
  const updateZones = useEditorStore((state) => state.updateZones)
  const templates = getAllTemplates()

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return templates.filter((template) => {
      const haystack = [template.name, template.description, template.category, ...template.tags].join(" ").toLowerCase()
      const categoryMatches = category === "all" || haystack.includes(category)
      const queryMatches = !normalizedQuery || haystack.includes(normalizedQuery)
      return categoryMatches && queryMatches
    })
  }, [category, query, templates])

  return (
    <div data-editor-panel="templates" data-testid="panel-templates" className="grid gap-6 p-5">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Templates</div>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-zinc-900 dark:text-white">Choose a supermarket layout</h2>
      </header>
      <Input placeholder="Search templates" value={query} onChange={(event) => setQuery(event.target.value)} />
      <div className="flex flex-wrap gap-2">
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            className={cn("rounded-full border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-all", category === item ? "border-zinc-300 bg-zinc-200/70 text-zinc-900 shadow-inner dark:border-white/20 dark:bg-white/10 dark:text-white" : "border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-zinc-200")}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <div className="grid gap-3">
        {filtered.map((template) => {
          const current = zones?.templateSlug === template.slug
          return (
            <div key={template.slug} data-testid="template-card" data-template-slug={template.slug} className={cn("grid gap-4 rounded-xl bg-white p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/60 transition-all hover:bg-red-50 hover:ring-red-500/30 dark:bg-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:ring-white/[0.05] dark:hover:bg-red-500/5 dark:hover:ring-red-500/20", current && "bg-slate-50/80 ring-2 ring-emerald-500/40 hover:bg-slate-50/80 hover:ring-emerald-500/40 dark:bg-white/[0.05] dark:ring-emerald-500/50 dark:hover:bg-white/[0.05] dark:hover:ring-emerald-500/50")}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[15px] font-bold text-zinc-900 dark:text-zinc-100">{template.name}</div>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">{template.description}</p>
                </div>
                {current ? <Badge className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400 border-emerald-500/20">Current</Badge> : null}
              </div>
              <div className="flex flex-wrap gap-1">
                {template.tags.slice(0, 3).map((tag) => (
                  <Badge key={tag} variant="outline">
                    {tag}
                  </Badge>
                ))}
              </div>
              <Button
                type="button"
                variant={current ? "secondary" : "ghost"}
                className={cn("w-full rounded-lg font-bold transition-all", current ? "bg-emerald-500/20 text-emerald-700 shadow-[inset_0_1px_0_rgba(16,185,129,0.1)] hover:bg-emerald-500/30 dark:text-emerald-400" : "bg-zinc-100 text-zinc-600 hover:bg-red-100 hover:text-red-600 dark:bg-white/[0.02] dark:text-zinc-400 dark:hover:bg-red-500/10 dark:hover:text-red-400")}
                onClick={() =>
                  updateZones((oldZones) => ({
                    ...template.defaultZones,
                    language: oldZones.language,
                    copyOverrides: oldZones.copyOverrides,
                    templateSlug: template.slug,
                    productGrid: {
                      ...template.defaultZones.productGrid,
                      productIds: oldZones.productGrid.productIds,
                      productCount: oldZones.productGrid.productIds.length || template.defaultZones.productGrid.productCount,
                    },
                  }))
                }
              >
                {current ? "Applied" : "Apply"}
              </Button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
