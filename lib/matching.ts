import { normalizeImageBankQuery, searchImageBankItems } from "@/lib/image-bank-search"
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
  brand?: string | null
  category?: string | null
  aliases?: string[] | null
  terms: string
}

function normalize(value: string) {
  return normalizeImageBankQuery(value)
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
      brand: item.brand ?? null,
      category: item.category ?? null,
      aliases,
      terms,
    }

    const variants =
      item.variants?.map((variant) => ({
        id: item.id,
        canonical_name: item.canonical_name,
        display_name: variant.name,
        image_url: variant.image_url,
        brand: item.brand ?? null,
        category: item.category ?? null,
        aliases,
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

    const [result] = searchImageBankItems(
      records.map((record, index) => ({
        id: record.id ?? `${record.canonical_name}-${index}`,
        canonical_name: record.canonical_name,
        display_name: record.display_name,
        image_url: record.image_url,
        brand: record.brand ?? null,
        category: record.category ?? null,
        aliases: record.aliases ?? [],
        source: "system" as const,
      })),
      { query: normalizedName, brandPriority: "branded-first" }
    )
    const score = result ? 0.85 : 0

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
      image_url: result.image_url,
      score,
      display_name: result.display_name,
      image_bank_id: result.id,
    }
  })
}
