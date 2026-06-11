"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Camera, Loader2, Plus, Save, X } from "lucide-react"
import { toast } from "sonner"

import { ProductLookupDialog } from "@/components/product-lookup/ProductLookupDialog"
import { ProductNameAutocomplete } from "@/components/baskets/ProductNameAutocomplete"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MAX_ITEMS_PER_BASKET } from "@/lib/baskets"
import { rememberRecentBasket } from "@/lib/basket-storage"
import { cn } from "@/lib/utils"
import type { BasketItem } from "@/lib/baskets"

type DraftItem = {
  product_name: string
  price: string
  mrp: string
  unit: string
  image_url: string | null
  image_bank_id: string | null
}

function emptyItem(): DraftItem {
  return { product_name: "", price: "", mrp: "", unit: "", image_url: null, image_bank_id: null }
}

function toDraft(item: BasketItem): DraftItem {
  return {
    product_name: item.product_name,
    price: item.price != null ? String(item.price) : "",
    mrp: item.mrp != null ? String(item.mrp) : "",
    unit: item.unit ?? "",
    image_url: item.image_url,
    image_bank_id: item.image_bank_id,
  }
}

function toPayload(items: DraftItem[]) {
  return items
    .map((item, index) => {
      const name = item.product_name.trim()
      if (!name) return null
      const price = item.price.trim() === "" ? null : Number(item.price)
      const mrp = item.mrp.trim() === "" ? null : Number(item.mrp)
      return {
        position: index,
        product_name: name,
        price: Number.isFinite(price as number) ? price : null,
        mrp: Number.isFinite(mrp as number) ? mrp : null,
        unit: item.unit.trim() || null,
        image_url: item.image_url,
        image_bank_id: item.image_bank_id,
      }
    })
    .filter((value) => value !== null)
}

interface BasketEditorProps {
  mode: "new" | "edit"
  initialName?: string
  initialItems?: BasketItem[]
  basketId?: string
  title: string
  subtitle: string
  backHref?: string
}

export function BasketEditor({
  mode,
  initialName = "",
  initialItems = [],
  basketId,
  title,
  subtitle,
  backHref = "/baskets",
}: BasketEditorProps) {
  const router = useRouter()
  const [name, setName] = useState(initialName)
  const [items, setItems] = useState<DraftItem[]>(() => {
    if (initialItems.length > 0) return initialItems.map(toDraft)
    return [emptyItem()]
  })
  const [lookupForIndex, setLookupForIndex] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)

  // Refs for auto-save on unmount / back navigation.
  const persistedIdRef = useRef<string | null>(basketId ?? null)
  const persistedModeRef = useRef<"new" | "edit">(mode)
  const lastSavedSerializedRef = useRef<string>(
    JSON.stringify({ name: initialName, items: initialItems.map(toDraft) })
  )
  const stateRef = useRef({ name, items })
  stateRef.current = { name, items }

  useEffect(() => {
    setName(initialName)
  }, [initialName])

  function updateItem(index: number, patch: Partial<DraftItem>) {
    setItems((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  function removeItem(index: number) {
    setItems((current) => {
      const next = current.filter((_, i) => i !== index)
      return next.length === 0 ? [emptyItem()] : next
    })
  }

  function addItem() {
    if (items.length >= MAX_ITEMS_PER_BASKET) {
      toast.error(`A basket can hold up to ${MAX_ITEMS_PER_BASKET} products.`)
      return
    }
    setItems((current) => [...current, emptyItem()])
  }

  function buildSavePayload() {
    const current = stateRef.current
    const trimmedName = current.name.trim()
    const payloadItems = toPayload(current.items)
    return { trimmedName, payloadItems }
  }

  function isDirty() {
    return JSON.stringify(stateRef.current) !== lastSavedSerializedRef.current
  }

  async function save({ silent = false }: { silent?: boolean } = {}) {
    const { trimmedName, payloadItems } = buildSavePayload()
    if (!trimmedName) {
      if (!silent) toast.error("Give the basket a name")
      return false
    }
    if (payloadItems.length === 0) {
      if (!silent) toast.error("Add at least one product")
      return false
    }

    setSaving(true)
    try {
      const useEdit = persistedModeRef.current === "edit" && persistedIdRef.current
      const url = useEdit ? `/api/baskets/${persistedIdRef.current}` : "/api/baskets"
      const method = useEdit ? "PUT" : "POST"
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName, items: payloadItems }),
      })
      if (!response.ok) {
        const data = await response.json().catch(() => null)
        if (!silent) toast.error(data?.error ?? "Could not save basket")
        return false
      }
      const result = await response.json().catch(() => null)
      const id = useEdit ? persistedIdRef.current : result?.basket?.id
      if (id) {
        persistedIdRef.current = id
        persistedModeRef.current = "edit"
        rememberRecentBasket({
          id,
          name: trimmedName,
          store_id: "",
          created_at: new Date().toISOString(),
          preview_image_url: null,
          item_count: payloadItems.length,
          item_image_urls: [],
        })
      }
      lastSavedSerializedRef.current = JSON.stringify(stateRef.current)
      if (!silent) toast.success(mode === "new" ? "Basket created" : "Basket saved")
      return true
    } finally {
      setSaving(false)
    }
  }

  async function saveAndExit() {
    const { trimmedName, payloadItems } = buildSavePayload()
    if (trimmedName && payloadItems.length > 0 && isDirty()) {
      await save({ silent: true })
    }
    router.push(backHref)
    router.refresh()
  }

  // Background auto-save on unmount or tab close. Uses keepalive so it
  // survives navigation. Skips when nothing has changed since the last save.
  useEffect(() => {
    function flush() {
      if (!isDirty()) return
      const { trimmedName, payloadItems } = buildSavePayload()
      if (!trimmedName || payloadItems.length === 0) return
      const useEdit = persistedModeRef.current === "edit" && persistedIdRef.current
      const url = useEdit ? `/api/baskets/${persistedIdRef.current}` : "/api/baskets"
      const method = useEdit ? "PUT" : "POST"
      try {
        fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: trimmedName, items: payloadItems }),
          keepalive: true,
        }).catch(() => {})
        lastSavedSerializedRef.current = JSON.stringify(stateRef.current)
      } catch {
        // ignore
      }
    }

    window.addEventListener("beforeunload", flush)
    return () => {
      window.removeEventListener("beforeunload", flush)
      flush()
    }
  }, [])

  async function handleManualSave() {
    const ok = await save()
    if (ok) router.push(backHref)
  }

  const visibleCount = items.filter((item) => item.product_name.trim() !== "").length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void saveAndExit()}
            aria-label="Save and go back"
            className={buttonVariants({ variant: "ghost", size: "icon" })}
          >
            <ArrowLeft className="size-4" aria-hidden />
          </button>
          <div>
            <h1 className="text-2xl font-black leading-tight">{title}</h1>
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        <div className="text-sm font-semibold text-muted-foreground">
          {visibleCount} / {MAX_ITEMS_PER_BASKET} products
        </div>
      </div>

      <div className="grid w-full max-w-md gap-1">
        <Label htmlFor="basket-name" className="text-xs">
          Basket name
        </Label>
        <Input
          id="basket-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Weekend Essentials"
          maxLength={80}
          className="h-9"
        />
      </div>

      <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {items.map((item, index) => {
          const hasImage = Boolean(item.image_url)
          return (
            <Card key={index} className="relative grid gap-1.5 overflow-visible p-2">
              <button
                type="button"
                onClick={() => removeItem(index)}
                aria-label="Remove product"
                className="absolute -right-1.5 -top-1.5 z-10 grid size-5 place-items-center rounded-full border bg-background text-muted-foreground shadow-sm hover:bg-destructive hover:text-destructive-foreground"
              >
                <X className="size-3" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => setLookupForIndex(index)}
                className={cn(
                  "group relative grid aspect-square w-full place-items-center overflow-hidden rounded-[8px] border-2 border-dashed bg-muted/40 text-[10px] font-semibold text-muted-foreground transition hover:border-primary hover:bg-primary/5",
                  hasImage && "border-solid"
                )}
                aria-label="Open product lookup"
              >
                {hasImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.image_url ?? ""} alt={item.product_name || "Product"} className="h-full w-full object-contain" />
                ) : (
                  <span className="flex flex-col items-center gap-0.5">
                    <Camera className="size-4" aria-hidden />
                    Click to look up
                  </span>
                )}
                <span className="absolute right-1 top-1 flex items-center gap-0.5 rounded-full bg-primary px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-primary-foreground opacity-90">
                  <Camera className="size-2.5" aria-hidden /> LOOKUP
                </span>
              </button>
              <ProductNameAutocomplete
                value={item.product_name}
                onChange={(value) => updateItem(index, { product_name: value })}
                onPick={(fill) =>
                  updateItem(index, {
                    product_name: fill.display_name,
                    image_url: fill.image_url,
                    image_bank_id: fill.image_bank_id,
                    price: fill.price != null ? String(fill.price) : "",
                    mrp: fill.mrp != null ? String(fill.mrp) : "",
                    unit: fill.unit,
                  })
                }
              />
              <div className="grid grid-cols-3 gap-1">
                <Input
                  value={item.price}
                  onChange={(event) => updateItem(index, { price: event.target.value })}
                  placeholder="Price"
                  inputMode="decimal"
                  className="h-7 px-1.5 text-[11px]"
                />
                <Input
                  value={item.mrp}
                  onChange={(event) => updateItem(index, { mrp: event.target.value })}
                  placeholder="MRP"
                  inputMode="decimal"
                  className="h-7 px-1.5 text-[11px]"
                />
                <Input
                  value={item.unit}
                  onChange={(event) => updateItem(index, { unit: event.target.value })}
                  placeholder="Unit"
                  maxLength={32}
                  className="h-7 px-1.5 text-[11px]"
                />
              </div>
            </Card>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={addItem}
          disabled={items.length >= MAX_ITEMS_PER_BASKET}
        >
          <Plus className="size-4" aria-hidden /> Add Product
        </Button>
        <div className="flex items-center gap-2">
          <Link href={backHref} className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
            Cancel
          </Link>
          <Button type="button" size="sm" onClick={() => void handleManualSave()} disabled={saving}>
            {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} Save Basket
          </Button>
        </div>
      </div>

      <ProductLookupDialog
        open={lookupForIndex !== null}
        onOpenChange={(open) => !open && setLookupForIndex(null)}
        onPick={(pick) => {
          if (lookupForIndex === null) return
          updateItem(lookupForIndex, {
            product_name: pick.display_name,
            image_url: pick.image_url,
            image_bank_id: pick.id,
            price: pick.price != null ? String(pick.price) : "",
            mrp: pick.mrp != null ? String(pick.mrp) : "",
          })
          setLookupForIndex(null)
        }}
      />
    </div>
  )
}
