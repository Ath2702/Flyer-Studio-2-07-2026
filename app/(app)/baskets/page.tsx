"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { Loader2, Plus, ShoppingBasket, Sparkles, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useConfirm } from "@/components/common/ConfirmDialogProvider"
import { MAX_BASKETS_PER_STORE } from "@/lib/baskets"
import { cn } from "@/lib/utils"
import type { BasketSummary } from "@/lib/baskets"

const DEFAULT_FLYER_TEMPLATE_SLUG = "weekend-big-deals"

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
}

export default function BasketsPage() {
  const router = useRouter()
  const [baskets, setBaskets] = useState<BasketSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [openingEditorId, setOpeningEditorId] = useState<string | null>(null)
  const confirm = useConfirm()

  async function load() {
    setLoading(true)
    try {
      const response = await fetch("/api/baskets")
      if (!response.ok) {
        setBaskets([])
        return
      }
      const data = await response.json()
      setBaskets(data.baskets ?? [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  async function openInFlyerEditor(basket: BasketSummary) {
    setOpeningEditorId(basket.id)
    try {
      const response = await fetch("/api/flyers/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateSlug: DEFAULT_FLYER_TEMPLATE_SLUG, title: basket.name }),
      })
      if (response.ok) {
        const payload = (await response.json()) as { flyerId?: string }
        if (payload.flyerId) {
          router.push(`/studio/${payload.flyerId}?basketId=${encodeURIComponent(basket.id)}`)
          return
        }
      }
      const data = await response.json().catch(() => null)
      toast.error(data?.error ?? "Could not open in flyer editor")
    } catch {
      toast.error("Could not open in flyer editor")
    } finally {
      setOpeningEditorId(null)
    }
  }

  async function deleteBasket(basket: BasketSummary) {
    const proceed = await confirm({
      title: `Delete "${basket.name}"?`,
      description: "This basket and all its products will be permanently removed. This cannot be undone.",
      confirmText: "Delete basket",
      cancelText: "Keep it",
      variant: "destructive",
    })
    if (!proceed) return
    setDeletingId(basket.id)
    try {
      const response = await fetch(`/api/baskets/${basket.id}`, { method: "DELETE" })
      if (!response.ok) {
        const data = await response.json().catch(() => null)
        toast.error(data?.error ?? "Could not delete basket")
        return
      }
      toast.success("Basket deleted")
      setBaskets((current) => current.filter((b) => b.id !== basket.id))
    } finally {
      setDeletingId(null)
    }
  }

  const limitReached = baskets.length >= MAX_BASKETS_PER_STORE

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black">Product Baskets</h1>
          <p className="text-muted-foreground">
            Save up to {MAX_BASKETS_PER_STORE} reusable product lists. Load any basket into your flyer with one click.
          </p>
        </div>
        <Link
          href="/baskets/new"
          data-testid="create-basket"
          aria-disabled={limitReached}
          className={cn(buttonVariants({ variant: "default" }), limitReached && "pointer-events-none opacity-50")}
        >
          <Plus className="size-4" aria-hidden /> New Basket
        </Link>
      </div>

      {limitReached ? (
        <div className="rounded-[8px] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          You&apos;ve reached the limit of {MAX_BASKETS_PER_STORE} baskets. Delete an unused one to create more.
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground animate-fade-in">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Loading baskets...
        </div>
      ) : baskets.length === 0 ? (
        <Card className="grid place-items-center gap-3 border-2 border-dashed py-16 text-center animate-rise-in">
          <ShoppingBasket className="size-12 text-muted-foreground" aria-hidden />
          <p className="text-lg font-semibold">No baskets yet</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Build a basket once, then load it into any flyer to skip re-entering product names, prices, and images.
          </p>
          <Link href="/baskets/new" data-testid="create-basket" className={buttonVariants({ variant: "default" })}>
            <Plus className="size-4" aria-hidden /> Create your first basket
          </Link>
        </Card>
      ) : (
        <div className="stagger-reveal grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {baskets.map((basket) => {
            // Always render 15 cells (3 rows x 5 cols); pad with empty placeholders.
            const cells = Array.from({ length: 15 }, (_, i) => basket.item_image_urls[i] ?? null)
            return (
              <Card key={basket.id} className="group overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-primary/10">
                <Link href={`/baskets/${basket.id}`} className="block">
                  <div className="relative bg-muted/40 p-2">
                    <div className="grid grid-cols-5 grid-rows-3 gap-1">
                      {cells.map((url, i) => (
                        <div
                          key={i}
                          className="aspect-square overflow-hidden rounded-[4px] border border-dashed border-muted-foreground/20 bg-background"
                        >
                          {url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={url} alt="" className="h-full w-full object-contain" />
                          ) : null}
                        </div>
                      ))}
                    </div>
                    <span className="absolute right-2 top-2 rounded-full bg-background/95 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide shadow-sm">
                      {basket.item_count} / 15
                    </span>
                  </div>
                </Link>
                <CardContent className="grid gap-2 p-3">
                  <div className="min-w-0">
                    <div className="truncate text-base font-bold">{basket.name}</div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Created {formatDate(basket.created_at)}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Link
                      href={`/baskets/${basket.id}`}
                      className={cn(buttonVariants({ variant: "outline", size: "sm" }), "flex-1")}
                    >
                      Open
                    </Link>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => void openInFlyerEditor(basket)}
                      disabled={openingEditorId === basket.id}
                      aria-label={`Open basket ${basket.name} in flyer editor`}
                    >
                      {openingEditorId === basket.id ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden />
                      ) : (
                        <Sparkles className="size-4" aria-hidden />
                      )}
                      <span>Open in Flyer Editor</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteBasket(basket)}
                      disabled={deletingId === basket.id}
                      aria-label={`Delete basket ${basket.name}`}
                    >
                      {deletingId === basket.id ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden />
                      ) : (
                        <Trash2 className="size-4" aria-hidden />
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
