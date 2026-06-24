"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Loader2, ShoppingBasket, X } from "lucide-react"
import { toast } from "sonner"

import { Button, buttonVariants } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { MAX_ITEMS_PER_BASKET } from "@/lib/baskets"
import type { BasketSummary } from "@/lib/baskets"
import { dispatchBasketsChanged } from "@/lib/basket-storage"
import { buildQueryCacheKey, cachedQuery } from "@/lib/client/query-cache"
import type { LocalImage } from "@/lib/image-storage"
import { cn } from "@/lib/utils"

interface AddToBasketMenuProps {
  image: LocalImage & {
    image_bank_id?: string | null
    thumb_url?: string | null
    needs_details?: boolean | null
  }
}

export function AddToBasketMenu({ image }: AddToBasketMenuProps) {
  const [open, setOpen] = useState(false)
  const [baskets, setBaskets] = useState<BasketSummary[]>([])
  const [loading, setLoading] = useState(false)
  const [pushingId, setPushingId] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setLoading(true)
    cachedQuery(buildQueryCacheKey({ route: "/api/baskets", storeId: "current" }), async () => {
      const response = await fetch("/api/baskets")
      if (!response.ok) return []
      const data = await response.json()
      return (data.baskets ?? []) as BasketSummary[]
    })
      .then(setBaskets)
      .finally(() => setLoading(false))
  }, [open])

  async function pushTo(basket: BasketSummary) {
    if (basket.item_count >= MAX_ITEMS_PER_BASKET) {
      toast.error(`"${basket.name}" is full (${MAX_ITEMS_PER_BASKET} products).`)
      return
    }
    setPushingId(basket.id)
    try {
      const response = await fetch(`/api/baskets/${basket.id}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_name: image.display_name,
          image_url: image.image_url,
          thumb_url: image.thumb_url ?? null,
          image_bank_id: image.image_bank_id ?? null,
          brand: image.brand ?? null,
          category: image.category ?? image.fmcg_category ?? null,
          source: image.image_bank_id ? "library" : "upload",
          needs_details: image.needs_details ?? true,
        }),
      })
      if (!response.ok) {
        const data = await response.json().catch(() => null)
        toast.error(data?.error ?? "Could not add to basket")
        return
      }
      const data = await response.json().catch(() => null)
      if (data?.duplicates) {
        toast.message("Already in basket", { description: `${image.display_name} already exists in "${basket.name}".` })
        return
      }
      toast.success(`Added to "${basket.name}"`)
      dispatchBasketsChanged()
      setBaskets((current) =>
        current.map((b) => (b.id === basket.id ? { ...b, item_count: b.item_count + 1 } : b))
      )
    } finally {
      setPushingId(null)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            size="sm"
            variant="default"
            className="absolute bottom-2 left-2 right-2 opacity-0 transition group-hover:opacity-100"
            aria-label="Add to a basket"
          >
            <ShoppingBasket className="size-3.5" aria-hidden /> Add to Basket
          </Button>
        }
      />
      <PopoverContent align="start" className="w-72 p-2">
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Add to basket
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-muted-foreground hover:text-foreground"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>
        {loading ? (
          <div className="flex items-center gap-2 px-2 py-3 text-xs text-muted-foreground">
            <Loader2 className="size-3 animate-spin" aria-hidden /> Loading...
          </div>
        ) : baskets.length === 0 ? (
          <div className="grid gap-2 px-2 py-3 text-xs">
            <span className="text-muted-foreground">No baskets yet.</span>
            <Link
              href="/baskets/new"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              onClick={() => setOpen(false)}
            >
              Create one
            </Link>
          </div>
        ) : (
          <div className="grid max-h-60 gap-1 overflow-auto">
            {baskets.map((basket) => {
              const isFull = basket.item_count >= MAX_ITEMS_PER_BASKET
              const isPushing = pushingId === basket.id
              return (
                <button
                  key={basket.id}
                  type="button"
                  onClick={() => void pushTo(basket)}
                  disabled={isFull || isPushing}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-left text-xs transition hover:bg-muted",
                    (isFull || isPushing) && "opacity-50"
                  )}
                >
                  <span className="min-w-0 flex-1 truncate font-semibold">{basket.name}</span>
                  <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    {basket.item_count} / {MAX_ITEMS_PER_BASKET}
                    {isFull ? " · FULL" : null}
                  </span>
                  {isPushing ? <Loader2 className="size-3 animate-spin" aria-hidden /> : null}
                </button>
              )
            })}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
