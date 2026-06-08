import Fuse from "fuse.js"

import type { ImageBankItem } from "@/lib/types"

export interface ProductForMatching {
  name: string
  sku?: string | null
}

export interface ImageMatchResult {
  name: string
  sku?: string | null
  image_url: string | null
  score: number
  display_name?: string
  image_bank_id?: string
}

interface SearchRecord {
  id?: string
  canonical_name: string
  display_name: string
  image_url: string
  terms: string
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function flattenBank(bank: ImageBankItem[]): SearchRecord[] {
  return bank.flatMap((item) => {
    const aliases = item.aliases ?? []
    const terms = normalize(
      [item.canonical_name, item.display_name, item.brand, item.category, ...aliases]
        .filter(Boolean)
        .join(" ")
    )
    const base = {
      id: item.id,
      canonical_name: item.canonical_name,
      display_name: item.display_name,
      image_url: item.image_url,
      terms,
    }

    const variants =
      item.variants?.map((variant) => ({
        id: item.id,
        canonical_name: item.canonical_name,
        display_name: variant.name,
        image_url: variant.image_url,
        terms: normalize([variant.name, item.display_name, ...aliases].join(" ")),
      })) ?? []

    return [base, ...variants]
  })
}

export function matchImageBank(
  products: ProductForMatching[],
  bank: ImageBankItem[],
  minimumScore = 0.6
): ImageMatchResult[] {
  const records = flattenBank(bank)
  const fuse = new Fuse(records, {
    includeScore: true,
    ignoreLocation: true,
    threshold: 0.42,
    keys: [
      { name: "display_name", weight: 0.5 },
      { name: "canonical_name", weight: 0.25 },
      { name: "terms", weight: 0.25 },
    ],
  })

  return products.map((product) => {
    const normalizedName = normalize(product.name)
    const exact = records.find((record) => {
      const recordText = `${normalize(record.display_name)} ${record.terms}`
      const productTokens = normalizedName.split(" ").filter(Boolean)
      return (
        recordText.includes(normalizedName) ||
        normalizedName.includes(normalize(record.display_name)) ||
        productTokens.every((token) => recordText.includes(token))
      )
    })

    if (exact) {
      return {
        name: product.name,
        sku: product.sku,
        image_url: exact.image_url,
        score: 1,
        display_name: exact.display_name,
        image_bank_id: exact.id,
      }
    }

    const [result] = fuse.search(normalizedName)
    const score = result ? Number((1 - (result.score ?? 1)).toFixed(2)) : 0

    if (!result || score < minimumScore) {
      return {
        name: product.name,
        sku: product.sku,
        image_url: null,
        score,
      }
    }

    return {
      name: product.name,
      sku: product.sku,
      image_url: result.item.image_url,
      score,
      display_name: result.item.display_name,
      image_bank_id: result.item.id,
    }
  })
}
