"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { Loader2, ShoppingBasket } from "lucide-react"

import { Button, buttonVariants } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useConfirm } from "@/components/common/ConfirmDialogProvider"
import { useEditorStore } from "@/lib/editor-store"
import { loadBasketIntoEditor } from "@/lib/load-basket-into-editor"
import { cn } from "@/lib/utils"
import type { BasketSummary } from "@/lib/baskets"

export function ChooseFromBasketsButton() {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [baskets, setBaskets] = useState<BasketSummary[]>([])
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)

  const productGrid = useEditorStore((state) => state.zones?.productGrid)
  const products = useEditorStore((state) => state.products)
  const setProducts = useEditorStore((state) => state.setProducts)
  const setProductStates = useEditorStore((state) => state.setProductStates)
  const updateZones = useEditorStore((state) => state.updateZones)
  const confirm = useConfirm()

  useEffect(() => {
    if (!open) return
    setLoading(true)
    fetch("/api/baskets")
      .then(async (response) => {
        if (!response.ok) {
          setBaskets([])
          return
        }
        const data = await response.json()
        setBaskets(data.baskets ?? [])
      })
      .finally(() => setLoading(false))
  }, [open])

  async function handlePick(summary: BasketSummary) {
    const currentCount = productGrid?.productIds?.length || productGrid?.productCount || products.length
    setConfirmingId(summary.id)
    const proceed = await confirm({
      title: "Load basket?",
      description: (
        <>
          This will replace the current {currentCount} product{currentCount === 1 ? "" : "s"} with{" "}
          <span className="font-semibold text-foreground">“{summary.name}”</span>.
        </>
      ),
      confirmText: "Replace products",
      cancelText: "Keep current",
      variant: "destructive",
    })
    setConfirmingId(null)
    if (!proceed) return
    setLoadingId(summary.id)
    try {
      const ok = await loadBasketIntoEditor(summary, { setProducts, setProductStates, updateZones })
      if (ok) setOpen(false)
    } finally {
      setLoadingId(null)
    }
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        {/* Only the basket icon is tinted green (success token) so the action is
            easy to spot without turning the whole control into a green button. */}
        <ShoppingBasket data-testid="choose-baskets-icon" className="size-4 text-emerald-600" aria-hidden /> Choose from Baskets
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Choose a Basket</DialogTitle>
          </DialogHeader>

          {loading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Loading baskets...
            </div>
          ) : baskets.length === 0 ? (
            <div className="grid gap-3 py-8 text-center">
              <p className="text-sm text-muted-foreground">You haven&apos;t created any baskets yet.</p>
              <Link
                href="/baskets/new"
                onClick={() => setOpen(false)}
                className={cn(buttonVariants({ variant: "default", size: "sm" }), "mx-auto")}
              >
                Create your first basket
              </Link>
            </div>
          ) : (
            <div className="grid max-h-[60vh] gap-3 overflow-auto sm:grid-cols-2 md:grid-cols-3">
              {baskets.map((basket, index) => {
                const isRecent = index === 0
                const isLoading = loadingId === basket.id
                const isConfirming = confirmingId === basket.id
                return (
                  <button
                    key={basket.id}
                    type="button"
                    onClick={() => void handlePick(basket)}
                    disabled={Boolean(confirmingId) || isLoading}
                    className="group relative overflow-hidden rounded-[8px] border bg-card text-left transition hover:border-primary hover:shadow-md disabled:opacity-60"
                  >
                    {isRecent ? (
                      <span className="absolute left-2 top-2 z-10 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-foreground shadow">
                        Recent
                      </span>
                    ) : null}
                    <div className="aspect-square w-full overflow-hidden bg-muted">
                      {basket.preview_image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={basket.preview_image_url}
                          alt={`${basket.name} preview`}
                          className="h-full w-full object-contain transition group-hover:scale-[1.02]"
                        />
                      ) : (
                        <div className="grid h-full w-full place-items-center text-muted-foreground">
                          <ShoppingBasket className="size-10 opacity-40" aria-hidden />
                        </div>
                      )}
                      {isLoading || isConfirming ? (
                        <div className="absolute inset-0 grid place-items-center bg-background/70">
                          {isLoading ? <Loader2 className="size-6 animate-spin" aria-hidden /> : null}
                        </div>
                      ) : null}
                    </div>
                    <div className="grid gap-0.5 p-2">
                      <div className="truncate text-sm font-bold">{basket.name}</div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {basket.item_count} {basket.item_count === 1 ? "product" : "products"}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
