"use client"

import { useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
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
    <div data-editor-panel="templates" data-testid="panel-templates" className="grid gap-4 p-4">
      <header>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Templates</div>
        <h2 className="mt-1 text-lg font-bold">Choose a supermarket layout</h2>
      </header>
      <Input placeholder="Search templates" value={query} onChange={(event) => setQuery(event.target.value)} />
      <div className="flex flex-wrap gap-2">
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            className={cn("rounded-full border px-3 py-1 text-xs font-semibold capitalize", category === item ? "bg-primary text-primary-foreground" : "bg-background hover:bg-muted")}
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
            <Card key={template.slug} data-testid="template-card" data-template-slug={template.slug} className={cn("gap-3 rounded-lg p-3", current && "ring-2 ring-primary")}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold">{template.name}</div>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{template.description}</p>
                </div>
                {current ? <Badge>Current</Badge> : null}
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
                variant={current ? "secondary" : "outline"}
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
                Apply
              </Button>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
