"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Camera, Loader2, Plus, Save, X } from "lucide-react"
import { toast } from "sonner"

import { ProductLookupDialog } from "@/components/product-lookup/ProductLookupDialog"
import { ProductNameAutocomplete } from "@/components/baskets/ProductNameAutocomplete"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { clearBasketDraft, readBasketDraft, writeBasketDraft, type BasketDraft } from "@/lib/basket-draft"
import { MAX_ITEMS_PER_BASKET } from "@/lib/baskets"
import { dispatchBasketsChanged, rememberRecentBasket } from "@/lib/basket-storage"
import { lookupPriceFromInventory, rememberPriceToInventory } from "@/lib/inventory-price-memory"
import { cn } from "@/lib/utils"
import type { BasketItem } from "@/lib/baskets"
import type { ProductPick } from "@/lib/image-bank-api"

type DraftItem = {
  product_name: string
  price: string
  mrp: string
  unit: string
  image_url: string | null
  thumb_url: string | null
  image_bank_id: string | null
}

const UNSAVED_BASKET_MESSAGE =
  "You have an unsaved basket with selected products. Save/create the basket or discard it before leaving."

const BASKET_LEAVE_TITLE = "Save basket before leaving?"
const BASKET_LEAVE_DESCRIPTION = "You have unsaved basket changes. Save now so your products are not lost."

function emptyItem(): DraftItem {
  return { product_name: "", price: "", mrp: "", unit: "", image_url: null, thumb_url: null, image_bank_id: null }
}

function toDraft(item: BasketItem): DraftItem {
  return {
    product_name: item.product_name,
    price: item.price != null ? String(item.price) : "",
    mrp: item.mrp != null ? String(item.mrp) : "",
    unit: item.unit ?? "",
    image_url: item.image_url,
    thumb_url: item.thumb_url ?? null,
    image_bank_id: item.image_bank_id,
  }
}

function draftToItems(draft: BasketDraft): DraftItem[] {
  return draft.selected_products.map((item) => ({
    product_name: item.product_name,
    price: item.price,
    mrp: item.mrp,
    unit: item.unit,
    image_url: item.image_url,
    thumb_url: item.thumb_url ?? null,
    image_bank_id: item.image_bank_id,
  }))
}

function isBlankDraft(item: DraftItem) {
  return item.product_name.trim() === "" && !item.image_url && !item.image_bank_id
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
        thumb_url: item.thumb_url,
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
  const [bulkLookupOpen, setBulkLookupOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [nameError, setNameError] = useState(false)
  const [basketDraft, setBasketDraft] = useState<BasketDraft | null>(null)
  const [leaveGuardOpen, setLeaveGuardOpen] = useState(false)
  const [pendingLeaveHref, setPendingLeaveHref] = useState(backHref)
  const [leaveError, setLeaveError] = useState<string | null>(null)

  // Refs for auto-save on unmount / back navigation.
  const persistedIdRef = useRef<string | null>(basketId ?? null)
  const persistedModeRef = useRef<"new" | "edit">(mode)
  const createdRef = useRef(false)
  const savingRef = useRef(false)
  const draftReadyRef = useRef(mode !== "new")
  const draftRecoveryPendingRef = useRef(false)
  const skipBackgroundFlushRef = useRef(false)
  const lastSaveErrorRef = useRef<string | null>(null)
  const lastSavedSerializedRef = useRef<string>(
    JSON.stringify({ name: initialName, items: initialItems.length > 0 ? initialItems.map(toDraft) : [emptyItem()] })
  )
  const stateRef = useRef({ name, items })
  stateRef.current = { name, items }

  useEffect(() => {
    setName(initialName)
  }, [initialName])

  function updateItem(index: number, patch: Partial<DraftItem>) {
    setItems((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  // Inventory-first price memory: when a product is added, fill any blank
  // price/MRP/unit from the store's remembered price. Store inventory wins over
  // the generic catalog price; values already present (manual edits) are kept.
  const withInventoryPrice = useCallback((base: DraftItem): DraftItem => {
    const name = base.product_name.trim()
    if (!name && !base.image_bank_id) return base
    const memory = lookupPriceFromInventory({ image_bank_id: base.image_bank_id, name })
    if (!memory) return base
    return {
      ...base,
      price: memory.sale_price != null ? String(memory.sale_price) : base.price,
      mrp: memory.mrp != null ? String(memory.mrp) : base.mrp,
      unit: memory.unit ?? base.unit,
    }
  }, [])

  // Save a basket item's price/MRP/unit back to store inventory so the next
  // basket auto-fills it. Never writes blank values over an existing price.
  const rememberItemPrice = useCallback((index: number, { silent = false }: { silent?: boolean } = {}) => {
    const item = stateRef.current.items[index]
    if (!item) return
    const name = item.product_name.trim()
    if (!name) return
    const sale = item.price.trim() === "" ? null : Number(item.price)
    const mrp = item.mrp.trim() === "" ? null : Number(item.mrp)
    const validSale = sale != null && Number.isFinite(sale) && sale > 0
    const validMrp = mrp != null && Number.isFinite(mrp) && mrp > 0
    const unit = item.unit.trim() || null
    if (!validSale && !validMrp && !unit) return

    // Price memory is a best-effort convenience — it must never throw and break
    // basket save (e.g. localStorage quota full). Swallow any failure.
    try {
      const { updated, created, saved } = rememberPriceToInventory({
        image_bank_id: item.image_bank_id,
        name,
        sale_price: validSale ? sale : null,
        mrp: validMrp ? mrp : null,
        unit,
        image_url: item.image_url,
      })
      if (!silent && saved && (updated || created)) {
        toast.success("Price saved to inventory for next time.")
      }
    } catch {
      // ignore — basket save continues regardless of local price memory
    }
  }, [])

  function syncAllPricesToInventory() {
    try {
      stateRef.current.items.forEach((_, index) => rememberItemPrice(index, { silent: true }))
    } catch {
      // never let local price memory block a successful basket save
    }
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

  const selectedDraftItems = useCallback((nextItems = stateRef.current.items) => {
    return nextItems.filter((item) => !isBlankDraft(item))
  }, [])

  function appendPicks(picks: ProductPick[]) {
    setItems((current) => {
      const existingIds = new Set(current.map((item) => item.image_bank_id).filter((id): id is string => Boolean(id)))
      const fresh = picks.filter((pick) => !existingIds.has(pick.id))
      const skipped = picks.length - fresh.length

      // Drop trailing blank placeholder slots so new picks land in their place.
      const pruned = [...current]
      while (pruned.length > 0 && isBlankDraft(pruned[pruned.length - 1])) {
        pruned.pop()
      }

      const newDrafts: DraftItem[] = fresh.map((pick) =>
        withInventoryPrice({
          product_name: pick.display_name,
          price: pick.price != null ? String(pick.price) : "",
          mrp: pick.mrp != null ? String(pick.mrp) : "",
          unit: "",
          image_url: pick.image_url,
          thumb_url: pick.thumb_url ?? null,
          image_bank_id: pick.id,
        })
      )

      const combined = [...pruned, ...newDrafts].slice(0, MAX_ITEMS_PER_BASKET)

      if (skipped > 0) {
        toast.message(
          `${skipped} product${skipped === 1 ? " was" : "s were"} already in the basket and ${skipped === 1 ? "was" : "were"} skipped.`
        )
      }
      if (fresh.length > 0) {
        toast.success(`Added ${fresh.length} product${fresh.length === 1 ? "" : "s"} to basket.`)
      }

      return combined.length === 0 ? [emptyItem()] : combined
    })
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

  function navigateTo(href: string) {
    router.push(href)
    router.refresh()
  }

  function requestLeave(href = backHref) {
    if (!isDirty()) {
      navigateTo(href)
      return
    }
    setPendingLeaveHref(href)
    setLeaveError(null)
    setLeaveGuardOpen(true)
  }

  async function save({ silent = false }: { silent?: boolean } = {}) {
    lastSaveErrorRef.current = null
    const { trimmedName, payloadItems } = buildSavePayload()
    if (!trimmedName) {
      lastSaveErrorRef.current = "Please enter a basket name."
      if (!silent) {
        setNameError(true)
        toast.error("Please enter a basket name.")
      }
      return false
    }
    setNameError(false)
    if (payloadItems.length === 0) {
      lastSaveErrorRef.current = "Add at least one product"
      if (!silent) toast.error("Add at least one product")
      return false
    }

    savingRef.current = true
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
        lastSaveErrorRef.current = data?.error ?? "Could not save basket"
        if (!silent) toast.error(data?.error ?? "Could not save basket")
        return false
      }
      const result = await response.json().catch(() => null)
      const id = useEdit ? persistedIdRef.current : result?.basket?.id
      if (id) {
        persistedIdRef.current = id
        persistedModeRef.current = "edit"
        createdRef.current = true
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
      if (mode === "new") {
        clearBasketDraft()
        setBasketDraft(null)
        draftRecoveryPendingRef.current = false
      }
      lastSavedSerializedRef.current = JSON.stringify(stateRef.current)
      // Persist any valid prices to store inventory so future baskets reuse them.
      syncAllPricesToInventory()
      dispatchBasketsChanged()
      if (!silent) toast.success(mode === "new" ? "Basket created" : "Basket saved")
      return true
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  async function saveAndExit() {
    requestLeave(backHref)
  }

  async function saveAndLeave() {
    setLeaveError(null)
    const ok = await save({ silent: true })
    if (!ok) {
      const message = lastSaveErrorRef.current ?? "Could not save basket"
      setLeaveError(message)
      toast.error(message)
      return
    }
    setLeaveGuardOpen(false)
    navigateTo(pendingLeaveHref)
  }

  function leaveWithoutSaving() {
    skipBackgroundFlushRef.current = true
    if (mode === "new") {
      clearBasketDraft()
      setBasketDraft(null)
      draftRecoveryPendingRef.current = false
    }
    lastSavedSerializedRef.current = JSON.stringify(stateRef.current)
    setLeaveGuardOpen(false)
    navigateTo(pendingLeaveHref)
  }

  // Background auto-save on unmount or tab close. Uses keepalive so it
  // survives navigation. Skips when nothing has changed since the last save.
  useEffect(() => {
    function flush() {
      if (skipBackgroundFlushRef.current) return
      if (!isDirty()) return
      if (saving) return
      if (savingRef.current) return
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
      } catch {
        // ignore
      }
    }

    window.addEventListener("beforeunload", flush)
    return () => {
      window.removeEventListener("beforeunload", flush)
      flush()
    }
  }, [saving])

  useEffect(() => {
    if (mode !== "new" || initialItems.length > 0) return
    const draft = readBasketDraft()
    if (draft) {
      setBasketDraft(draft)
      draftRecoveryPendingRef.current = true
    }
    draftReadyRef.current = true
  }, [initialItems.length, mode])

  useEffect(() => {
    if (mode !== "new" || !draftReadyRef.current || createdRef.current) return
    const selected = selectedDraftItems(items)

    if (selected.length === 0) {
      if (!draftRecoveryPendingRef.current) clearBasketDraft()
      return
    }

    const nextDraft = writeBasketDraft({ name, selected_products: selected })
    if (nextDraft) {
      setBasketDraft(null)
      draftRecoveryPendingRef.current = false
    }
  }, [items, mode, name, selectedDraftItems])

  useEffect(() => {
    function warnBeforeUnload(event: BeforeUnloadEvent) {
      if (!isDirty()) return
      event.preventDefault()
      event.returnValue = UNSAVED_BASKET_MESSAGE
    }

    window.addEventListener("beforeunload", warnBeforeUnload)
    return () => window.removeEventListener("beforeunload", warnBeforeUnload)
  }, [])

  useEffect(() => {
    function onDocumentClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const target = event.target as Element | null
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null
      if (!anchor || anchor.target && anchor.target !== "_self") return

      const url = new URL(anchor.href, window.location.href)
      if (url.origin !== window.location.origin) return
      const href = `${url.pathname}${url.search}${url.hash}`
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
      if (href === current || !isDirty()) return

      event.preventDefault()
      setPendingLeaveHref(href)
      setLeaveError(null)
      setLeaveGuardOpen(true)
    }

    document.addEventListener("click", onDocumentClick, true)
    return () => document.removeEventListener("click", onDocumentClick, true)
  }, [])

  async function handleManualSave() {
    const ok = await save()
    if (ok) router.push(backHref)
  }

  const visibleCount = items.filter((item) => item.product_name.trim() !== "").length
  const draftProductCount = basketDraft?.selected_products.length ?? 0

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
        <div className="flex items-center gap-4">
          <div className="text-sm font-semibold text-muted-foreground hidden sm:block">
            {visibleCount} / {MAX_ITEMS_PER_BASKET} products
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => setBulkLookupOpen(true)}
            disabled={visibleCount >= MAX_ITEMS_PER_BASKET}
            data-testid="add-product"
            className="bg-[#ED1648] hover:bg-[#ED1648]/90 text-white"
          >
            <Plus className="mr-1.5 size-4" aria-hidden /> Add Products
          </Button>
        </div>
      </div>

      {mode === "new" && basketDraft ? (
        <div
          data-testid="basket-draft-recovery"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-amber-200 bg-amber-50 p-3 text-sm"
        >
          <div>
            <div className="font-bold text-amber-950">Unsaved basket draft found</div>
            <p className="text-xs font-medium text-amber-800">
              You selected {draftProductCount} product{draftProductCount === 1 ? "" : "s"} but did not create the basket.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                const restoredItems = draftToItems(basketDraft)
                setItems(restoredItems.length ? restoredItems : [emptyItem()])
                if (!name.trim() && basketDraft.name.trim()) setName(basketDraft.name)
                setBasketDraft(null)
                draftRecoveryPendingRef.current = false
              }}
            >
              Continue draft
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                clearBasketDraft()
                setBasketDraft(null)
                draftRecoveryPendingRef.current = false
              }}
            >
              Discard draft
            </Button>
          </div>
        </div>
      ) : null}

      <div
        data-testid="basket-name-section"
        className={cn(
          "w-full max-w-xl overflow-hidden rounded-[10px] border bg-card p-4 shadow-sm",
          "border-l-4 border-t-4 border-l-[#ED1648] border-t-[#ED1648]",
          nameError ? "border-[#ED1648]" : "border-border"
        )}
      >
        <Label htmlFor="basket-name" className="text-sm font-bold text-foreground">
          Basket Name <span className="text-[#ED1648]">*</span>
        </Label>
        <p className="mt-0.5 text-xs text-muted-foreground">Name this product list so you can reuse it later.</p>
        <Input
          id="basket-name"
          data-testid="basket-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            if (nameError) setNameError(false)
          }}
          placeholder="e.g. Weekend Essentials"
          maxLength={80}
          aria-invalid={nameError}
          className={cn(
            "mt-2 h-11 text-base focus-visible:border-[#ED1648] focus-visible:ring-[#ED1648]/30",
            nameError && "border-[#ED1648]"
          )}
        />
        {nameError ? (
          <p data-testid="basket-name-error" className="mt-1.5 text-xs font-semibold text-[#ED1648]">
            Please enter a basket name.
          </p>
        ) : (
          <p className="mt-1.5 text-[11px] text-muted-foreground">Example: Weekend Offers, Monthly Grocery, Dairy Deals</p>
        )}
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
                  <img src={item.thumb_url || item.image_url || ""} alt={item.product_name || "Product"} loading="lazy" decoding="async" className="h-full w-full object-contain" />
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
                  updateItem(
                    index,
                    withInventoryPrice({
                      product_name: fill.display_name,
                      image_url: fill.image_url,
                      thumb_url: fill.thumb_url ?? null,
                      image_bank_id: fill.image_bank_id || null,
                      price: fill.price != null ? String(fill.price) : "",
                      mrp: fill.mrp != null ? String(fill.mrp) : "",
                      unit: fill.unit,
                    })
                  )
                }
              />
              <div className="grid grid-cols-3 gap-1">
                <Input
                  data-testid="product-sale-price"
                  data-product-index={index}
                  value={item.price}
                  onChange={(event) => updateItem(index, { price: event.target.value })}
                  onBlur={() => rememberItemPrice(index)}
                  placeholder="Price"
                  inputMode="decimal"
                  className="h-7 px-1.5 text-[11px]"
                />
                <Input
                  data-testid="product-mrp"
                  data-product-index={index}
                  value={item.mrp}
                  onChange={(event) => updateItem(index, { mrp: event.target.value })}
                  onBlur={() => rememberItemPrice(index)}
                  placeholder="MRP"
                  inputMode="decimal"
                  className="h-7 px-1.5 text-[11px]"
                />
                <Input
                  value={item.unit}
                  onChange={(event) => updateItem(index, { unit: event.target.value })}
                  onBlur={() => rememberItemPrice(index)}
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
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addItem}
            disabled={items.length >= MAX_ITEMS_PER_BASKET}
          >
            <Plus className="mr-1.5 size-4" aria-hidden /> Add Empty Slot
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={backHref}
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            onClick={(event) => {
              event.preventDefault()
              requestLeave(backHref)
            }}
          >
            Cancel
          </Link>
          <Button type="button" size="sm" data-testid="save-basket" onClick={() => void handleManualSave()} disabled={saving} className="bg-[#ED1648] hover:bg-[#ED1648]/90 text-white">
            {saving ? <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden /> : <Save className="mr-1.5 size-4" aria-hidden />} Save Basket
          </Button>
        </div>
      </div>

      {/* Single-row replacement lookup (existing per-card flow). */}
      <ProductLookupDialog
        open={lookupForIndex !== null}
        onOpenChange={(open) => !open && setLookupForIndex(null)}
        onPick={(pick) => {
          if (lookupForIndex === null) return
          const current = stateRef.current.items[lookupForIndex]
          updateItem(
            lookupForIndex,
            withInventoryPrice({
              product_name: pick.display_name,
              image_url: pick.image_url,
              thumb_url: pick.thumb_url ?? null,
              image_bank_id: pick.id,
              price: pick.price != null ? String(pick.price) : "",
              mrp: pick.mrp != null ? String(pick.mrp) : "",
              unit: current?.unit ?? "",
            })
          )
          setLookupForIndex(null)
        }}
      />

      {/* Bulk multi-select lookup for adding many products at once. */}
      <ProductLookupDialog
        open={bulkLookupOpen}
        onOpenChange={setBulkLookupOpen}
        mode="multi"
        maxSelection={Math.max(0, MAX_ITEMS_PER_BASKET - visibleCount)}
        excludeIds={items.map((item) => item.image_bank_id).filter((id): id is string => Boolean(id))}
        onPickMany={(picks) => {
          appendPicks(picks)
          setBulkLookupOpen(false)
        }}
      />

      <Dialog open={leaveGuardOpen} onOpenChange={setLeaveGuardOpen}>
        <DialogContent data-testid="basket-leave-guard" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{BASKET_LEAVE_TITLE}</DialogTitle>
            <DialogDescription>{BASKET_LEAVE_DESCRIPTION}</DialogDescription>
          </DialogHeader>
          {!name.trim() ? (
            <div className="space-y-1.5">
              <Label htmlFor="basket-leave-name" className="text-sm font-semibold">
                Basket name
              </Label>
              <Input
                id="basket-leave-name"
                data-testid="basket-leave-name-input"
                autoFocus
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  if (leaveError) setLeaveError(null)
                  if (nameError) setNameError(false)
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && name.trim() && !saving) {
                    event.preventDefault()
                    void saveAndLeave()
                  }
                }}
                placeholder="e.g. Weekend Essentials"
                disabled={saving}
              />
            </div>
          ) : null}
          {leaveError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
              {leaveError}
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setLeaveGuardOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="button" variant="outline" onClick={leaveWithoutSaving} disabled={saving}>
              Leave without saving
            </Button>
            <Button type="button" onClick={() => void saveAndLeave()} disabled={saving || !name.trim()}>
              {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
              Save and leave
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
