"use client"

import { useEffect, useState, use } from "react"
import { Loader2 } from "lucide-react"

import { BasketEditor } from "@/components/baskets/BasketEditor"
import type { BasketItem, BasketWithItems } from "@/lib/baskets"

export default function EditBasketPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const [basket, setBasket] = useState<BasketWithItems | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/baskets/${resolvedParams.id}`)
      .then(async (response) => {
        if (cancelled) return
        if (!response.ok) {
          const data = await response.json().catch(() => null)
          setError(data?.error ?? "Could not load basket")
          return
        }
        const data = await response.json()
        const raw = data.basket
        const normalized: BasketWithItems = {
          ...raw,
          items: (raw.items ?? []) as BasketItem[],
        }
        setBasket(normalized)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [resolvedParams.id])

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading basket...
      </div>
    )
  }
  if (error) {
    return (
      <div className="rounded-[8px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">{error}</div>
    )
  }
  if (!basket) return null

  return (
    <BasketEditor
      mode="edit"
      basketId={basket.id}
      initialName={basket.name}
      initialItems={basket.items}
      title="Edit Basket"
      subtitle="Up to 15 products per basket."
    />
  )
}
