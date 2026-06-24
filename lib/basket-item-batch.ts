import type { BasketItemInput } from "@/lib/baskets"

export interface BasketItemBatchInput extends BasketItemInput {
  brand?: string | null
  category?: string | null
  thumb_url?: string | null
  source?: "library" | "inventory" | "upload" | string | null
  needs_details?: boolean | null
}

export interface PreparedBasketItemRow {
  basket_id: string
  position: number
  product_name: string
  price: number | null
  mrp: number | null
  unit: string | null
  image_url: string | null
  image_bank_id: string | null
  brand: string | null
  category: string | null
  thumb_url: string | null
  source: string
  needs_details: boolean
}

interface PrepareBasketItemBatchRowsOptions {
  basketId: string
  currentCount: number
  maxItems: number
  existingImageBankIds: Set<string>
  items: BasketItemBatchInput[]
}

function cleanText(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null
}

function cleanNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

export function prepareBasketItemBatchRows({
  basketId,
  currentCount,
  maxItems,
  existingImageBankIds,
  items,
}: PrepareBasketItemBatchRowsOptions) {
  const rows: PreparedBasketItemRow[] = []
  const seenIncoming = new Set<string>()
  let duplicateCount = 0
  let skippedInvalid = 0
  let skippedForCapacity = 0
  const remaining = Math.max(0, maxItems - currentCount)

  for (const item of items) {
    const productName = cleanText(item.product_name)
    if (!productName) {
      skippedInvalid += 1
      continue
    }

    const imageBankId = cleanText(item.image_bank_id)
    if (imageBankId) {
      if (existingImageBankIds.has(imageBankId) || seenIncoming.has(imageBankId)) {
        duplicateCount += 1
        continue
      }
      seenIncoming.add(imageBankId)
    }

    if (rows.length >= remaining) {
      skippedForCapacity += 1
      continue
    }

    const price = cleanNumber(item.price)
    const mrp = cleanNumber(item.mrp)
    const unit = cleanText(item.unit)
    const needsDetails = Boolean(item.needs_details) || price === null || mrp === null || unit === null

    rows.push({
      basket_id: basketId,
      position: currentCount + rows.length,
      product_name: productName,
      price,
      mrp,
      unit,
      image_url: cleanText(item.image_url),
      image_bank_id: imageBankId,
      brand: cleanText(item.brand),
      category: cleanText(item.category),
      thumb_url: cleanText(item.thumb_url),
      source: cleanText(item.source) ?? (imageBankId ? "library" : "upload"),
      needs_details: needsDetails,
    })
  }

  return { rows, duplicateCount, skippedInvalid, skippedForCapacity }
}
