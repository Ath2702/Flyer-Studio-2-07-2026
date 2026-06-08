"use client"

import { useEffect, useMemo, useState } from "react"
import { Check, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { mergeProductWithState } from "@/lib/resolve-product-image"
import { sampleProducts } from "@/lib/sample-data"
import { useEditorStore, type ActiveTool } from "@/lib/editor-store"
import { useStoreProfile } from "@/lib/store-profile"

const DISMISS_KEY = "shelfsnap_quick_setup_dismissed_v1"

export function QuickSetupChecklist() {
  const [dismissed, setDismissed] = useState(false)
  const flyerId = useEditorStore((state) => state.flyerId)
  const zones = useEditorStore((state) => state.zones)
  const products = useEditorStore((state) => (state.products.length ? state.products : sampleProducts))
  const productStates = useEditorStore((state) => state.productStates)
  const setActiveTool = useEditorStore((state) => state.setActiveTool)
  const profile = useStoreProfile()

  useEffect(() => {
    setDismissed(localStorage.getItem(DISMISS_KEY) === "true")
  }, [])

  const items = useMemo<Array<{ label: string; complete: boolean; tool: ActiveTool }>>(() => {
    const ids = zones?.productGrid.productIds ?? []
    const gridProducts = ids
      .map((id) => {
        const product = products.find((item) => item.id === id)
        const state = productStates.find((item) => item.productId === id)
        return product ? mergeProductWithState(product, state) : null
      })
      .filter(Boolean)
    const pricesChecked = gridProducts.length > 0 && gridProducts.every((product) => Number(product?.sale_price) > 0)

    return [
      { label: "Template selected", complete: Boolean(flyerId), tool: "templates" },
      { label: "Products added", complete: ids.length > 0, tool: "products" },
      { label: "Prices checked", complete: pricesChecked, tool: "products" },
      { label: "Store phone added", complete: profile.whatsapp_number.trim().length > 0, tool: "store" },
      { label: "Export ready", complete: Boolean(flyerId) && ids.length > 0 && pricesChecked && profile.whatsapp_number.trim().length > 0, tool: "export" },
    ]
  }, [flyerId, productStates, products, profile.whatsapp_number, zones])

  const complete = items.filter((item) => item.complete).length
  const ready = complete === items.length

  if (dismissed) return null

  return (
    <Card className="selection-chrome absolute bottom-16 right-6 z-30 w-[280px] gap-3 rounded-lg p-4 shadow-lg">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-sm font-bold">{ready ? "Ready! Download your flyer" : "Quick setup"}</div>
          <div className="text-xs text-muted-foreground">{complete}/5 complete</div>
        </div>
        <button
          type="button"
          className="rounded-md p-1 text-muted-foreground hover:bg-muted"
          onClick={() => {
            localStorage.setItem(DISMISS_KEY, "true")
            setDismissed(true)
          }}
        >
          <X className="size-4" />
        </button>
      </div>
      {ready ? (
        <Button type="button" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setActiveTool("export")}>
          Ready! Download your flyer
        </Button>
      ) : (
        <div className="grid gap-2">
          {items.map((item) => (
            <button key={item.label} type="button" className="flex items-center gap-2 rounded-md p-1 text-left text-xs hover:bg-muted" onClick={() => setActiveTool(item.tool)}>
              <span className={item.complete ? "grid size-5 place-items-center rounded-full bg-emerald-100 text-emerald-700" : "grid size-5 place-items-center rounded-full bg-muted text-muted-foreground"}>
                {item.complete ? <Check className="size-3" /> : null}
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </Card>
  )
}
