"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { CheckCircle2, Loader2, ShoppingBasket } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { getLocalBasketDraftSummary } from "@/lib/ai-lab/local-basket"
import type { BasketSummary } from "@/lib/baskets"
import { cn } from "@/lib/utils"

const EMPTY_TEXT: Record<string, string> = {
  en: "You don't have any baskets yet. Create one first →",
  hi: "आपके पास कोई बास्केट नहीं है। पहले एक बनाएं →",
  mr: "तुमच्याकडे कोणतीही बास्केट नाही. प्रथम एक तयार करा →",
}

export function BasketSelector({
  selectedBasketId,
  onSelect,
  language,
}: {
  selectedBasketId: string | null
  onSelect: (basket: BasketSummary) => void
  language: string
}) {
  const [loading, setLoading] = useState(true)
  const [baskets, setBaskets] = useState<BasketSummary[]>([])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetch("/api/baskets")
      .then(async (response) => {
        if (!response.ok) return []
        const data = await response.json()
        return (data.baskets ?? []) as BasketSummary[]
      })
      .then((next) => {
        const fallback = next.length ? null : getLocalBasketDraftSummary()
        if (!cancelled) setBaskets(fallback ? [fallback] : next)
      })
      .catch(() => {
        const fallback = getLocalBasketDraftSummary()
        if (!cancelled) setBaskets(fallback ? [fallback] : [])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-32 items-center gap-2 rounded-[8px] border border-dashed border-[#D1D5DB] bg-white px-4 text-sm font-semibold text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading baskets...
      </div>
    )
  }

  if (baskets.length === 0) {
    return (
      <div className="grid min-h-36 place-items-center rounded-[8px] border border-dashed border-[#D1D5DB] bg-white p-6 text-center">
        <Link href="/baskets" className={cn(buttonVariants({ variant: "outline" }), "h-auto whitespace-normal")}>
          {EMPTY_TEXT[language] ?? EMPTY_TEXT.en}
        </Link>
      </div>
    )
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {baskets.map((basket) => {
        const selected = selectedBasketId === basket.id
        const images = basket.item_image_urls.slice(0, 3)
        return (
          <button
            key={basket.id}
            type="button"
            onClick={() => onSelect(basket)}
            className={cn(
              "group relative overflow-hidden rounded-[8px] border bg-white p-3 text-left transition hover:border-[#ED1648]/50 hover:shadow-sm",
              selected ? "border-[#ED1648] ring-2 ring-[#ED1648]/20" : "border-[#E5E7EB]"
            )}
          >
            {selected ? (
              <CheckCircle2 className="absolute right-3 top-3 size-5 text-[#ED1648]" aria-hidden />
            ) : null}
            <div className="mb-3 flex h-16 items-center gap-2">
              {images.length ? (
                images.map((src, index) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={`${src}-${index}`}
                    src={src}
                    alt=""
                    className="size-14 rounded-[8px] border border-[#E5E7EB] bg-[#F9FAFB] object-contain"
                  />
                ))
              ) : (
                <div className="grid size-14 place-items-center rounded-[8px] bg-[#F3F4F6] text-[#6B7280]">
                  <ShoppingBasket className="size-6" aria-hidden />
                </div>
              )}
            </div>
            <div className="pr-7 text-sm font-black text-[#111827]">{basket.name}</div>
            <div className="mt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {basket.item_count} {basket.item_count === 1 ? "product" : "products"}
            </div>
          </button>
        )
      })}
    </div>
  )
}
