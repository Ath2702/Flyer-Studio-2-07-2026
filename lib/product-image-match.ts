import Fuse from "fuse.js"

import { PRODUCT_IMAGE_BANK, type ProductImageBankItem } from "@/lib/product-image-bank"

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/\b\d+(\.\d+)?\s*(kg|g|gm|gram|grams|l|ltr|litre|liter|ml|pcs|pc|pack|dozen)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

const fuse = new Fuse(PRODUCT_IMAGE_BANK, {
  keys: [
    { name: "canonical_name", weight: 0.45 },
    { name: "aliases", weight: 0.45 },
    { name: "brand", weight: 0.1 },
  ],
  threshold: 0.38,
  ignoreLocation: true,
  includeScore: true,
})

function candidateTerms(item: ProductImageBankItem) {
  return [item.canonical_name, ...item.aliases].filter(Boolean).map((term) => normalize(String(term)))
}

export function findProductImageMatch(productName?: string | null): ProductImageBankItem | null {
  const query = normalize(productName ?? "")
  if (!query) return null

  const directMatch = PRODUCT_IMAGE_BANK.find((item) =>
    candidateTerms(item).some((term) => term === query || (term.length > 2 && (term.includes(query) || query.includes(term))))
  )
  if (directMatch) return directMatch

  const [match] = fuse.search(query)
  return match && (match.score ?? 1) <= 0.42 ? match.item : null
}
