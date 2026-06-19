import Fuse from "fuse.js"

import {
  getBrandPriorityScore,
  getFmcgPriorityScore,
  isBrandedImage,
  isGenericImage,
  isPackagedFmcgQuery,
  sortImageBankResults,
  type BrandPriorityFilter,
  type ImageBankSource,
} from "@/lib/image-bank-priority"

export interface SearchableImageBankItem {
  id: string
  canonical_name: string
  display_name: string
  brand: string | null
  category: string | null
  subcategory?: string | null
  pack_size?: string | null
  image_url: string
  thumb_url?: string | null
  aliases?: string[] | null
  variants?: unknown
  search_keywords?: string[] | null
  search_text?: string | null
  quality_score?: number | null
  needs_details?: boolean | null
  popularity_score?: number | null
  is_popular_fmcg?: boolean | null
  source?: ImageBankSource
  created_at?: string | null
}

export interface SearchImageBankOptions {
  query?: string
  category?: string
  brand?: string
  source?: "all" | "system" | "upload" | "needs_details"
  brandPriority?: BrandPriorityFilter
}

export interface PopularImageBankGroup<T extends SearchableImageBankItem = SearchableImageBankItem> {
  label: string
  items: T[]
}

const NOISE_WORDS = new Set(["packet", "pack", "pouch", "bottle", "jar", "pcs", "piece", "pieces", "pkt"])

const ALIAS_DICTIONARY: Record<string, string[]> = {
  biscuit: ["biscuits", "cookie", "cookies", "parle g", "parle-g", "marie", "good day", "sunfeast", "britannia"],
  biscuits: ["biscuit", "cookie", "cookies", "parle g", "parle-g", "marie", "good day", "sunfeast", "britannia"],
  atta: ["flour", "wheat flour", "aata", "aatta", "chakki atta", "aashirvaad"],
  aata: ["atta", "flour", "wheat flour", "chakki atta", "aashirvaad"],
  aatta: ["atta", "flour", "wheat flour", "chakki atta", "aashirvaad"],
  oil: ["cooking oil", "edible oil", "sunflower oil", "rice bran oil", "soybean oil", "tel", "saffola", "fortune"],
  tea: ["chai", "chaipatti", "chai patti", "tea powder", "tata tea", "red label", "brooke bond"],
  coffee: ["nescafe", "bru", "instant coffee"],
  noodles: ["maggi", "ramen", "top ramen", "instant noodles", "yippee"],
  namkeen: ["bhujia", "sev", "farsan", "snacks", "haldiram"],
  bhujia: ["namkeen", "sev", "farsan", "snacks", "haldiram"],
  masala: ["spice", "spices", "garam masala", "haldi", "turmeric", "mirchi", "catch", "everest", "mdh"],
  detergent: ["washing powder", "surf", "surf excel", "ariel", "rin", "tide"],
  surf: ["surf excel", "detergent", "washing powder"],
  soap: ["bathing soap", "handwash", "lifebuoy", "lux", "dove"],
  shampoo: ["hair care", "head shoulders", "head and shoulders", "clinic plus", "dove"],
  toothpaste: ["paste", "colgate", "pepsodent"],
  "cold drink": ["soft drink", "cola", "coca cola", "coca-cola", "pepsi", "7up"],
  "soft drink": ["cold drink", "cola", "coca cola", "coca-cola", "pepsi", "7up"],
  honey: ["dabur honey", "dabur", "honey jar"],
}

const POPULAR_GROUPS: Array<{ label: string; terms: string[] }> = [
  {
    label: "Top Branded Essentials",
    terms: ["tata tea", "aashirvaad", "saffola", "fortune", "amul", "dabur honey", "tata salt"],
  },
  {
    label: "Biscuits & Snacks",
    terms: ["biscuit", "biscuits", "snacks", "parle", "parle g", "britannia", "sunfeast", "haldiram", "bingo", "lays", "kurkure", "maggi"],
  },
  {
    label: "Beverages",
    terms: ["coca cola", "pepsi", "7up", "sprite", "bournvita", "nescafe", "bru", "maaza", "frooti"],
  },
  {
    label: "Masala & Kitchen",
    terms: ["catch", "everest", "mdh", "badshah", "masala", "turmeric", "garam masala"],
  },
  {
    label: "Cleaning & Personal Care",
    terms: ["surf excel", "vim", "harpic", "colgate", "nivea", "head shoulders", "clinic plus", "dove"],
  },
]

export function normalizeImageBankQuery(value: string | null | undefined) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[-_]+/g, " ")
    .replace(/[^a-z0-9.]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .filter((word) => !NOISE_WORDS.has(word))
    .map((word) => word.replace(/^(\d+(?:\.\d+)?)(kgs?|gms?|grams?|litres?|liters?|ltrs?)$/, (_, num, unit) => `${num}${unit[0]}`))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
}

function singularize(token: string) {
  if (token.endsWith("ies") && token.length > 4) return `${token.slice(0, -3)}y`
  if (token.endsWith("s") && token.length > 3 && !token.endsWith("ss")) return token.slice(0, -1)
  return token
}

export function getExpandedImageBankQueryTerms(query: string) {
  const normalized = normalizeImageBankQuery(query)
  const terms = new Set<string>()
  if (normalized) terms.add(normalized)
  for (const token of normalized.split(" ").filter(Boolean)) {
    terms.add(token)
    terms.add(singularize(token))
  }
  for (const [key, aliases] of Object.entries(ALIAS_DICTIONARY)) {
    const keyNorm = normalizeImageBankQuery(key)
    if (normalized === keyNorm || normalized.includes(keyNorm) || normalized.split(" ").some((token) => singularize(token) === keyNorm)) {
      for (const alias of aliases) {
        terms.add(normalizeImageBankQuery(alias))
        for (const token of normalizeImageBankQuery(alias).split(" ").filter(Boolean)) terms.add(token)
      }
    }
  }
  return Array.from(terms).filter(Boolean)
}

function itemFieldText(item: SearchableImageBankItem) {
  const aliases = item.aliases ?? []
  const searchKeywords = item.search_keywords ?? []
  return {
    displayName: normalizeImageBankQuery(item.display_name),
    canonicalName: normalizeImageBankQuery(item.canonical_name),
    brand: normalizeImageBankQuery(item.brand),
    category: normalizeImageBankQuery(item.category),
    subcategory: normalizeImageBankQuery(item.subcategory),
    packSize: normalizeImageBankQuery(item.pack_size),
    aliases: aliases.map((alias) => normalizeImageBankQuery(alias)).filter(Boolean),
    keywords: searchKeywords.map((keyword) => normalizeImageBankQuery(keyword)).filter(Boolean),
  }
}

function allItemText(item: SearchableImageBankItem) {
  const fields = itemFieldText(item)
  return [
    fields.displayName,
    fields.canonicalName,
    fields.brand,
    fields.category,
    fields.subcategory,
    fields.packSize,
    ...fields.aliases,
    ...fields.keywords,
  ]
    .filter(Boolean)
    .join(" ")
}

function containsWholeTerm(text: string, term: string) {
  if (!term) return false
  return new RegExp(`(^|\\s)${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`).test(text)
}

function scoreItem(item: SearchableImageBankItem, options: SearchImageBankOptions) {
  const query = normalizeImageBankQuery(options.query)
  const terms = getExpandedImageBankQueryTerms(options.query ?? "")
  const fields = itemFieldText(item)
  const text = allItemText(item)
  const exactBrand = Boolean(fields.brand && (containsWholeTerm(query, fields.brand) || terms.includes(fields.brand)))
  const productTerms = terms.filter((term) => term.length >= 2 && term !== fields.brand)
  const exactProduct = productTerms.some(
    (term) =>
      containsWholeTerm(fields.displayName, term) ||
      containsWholeTerm(fields.canonicalName, term) ||
      fields.displayName.includes(term) ||
      fields.canonicalName.includes(term)
  )
  const aliasMatch = productTerms.some((term) => fields.aliases.some((alias) => alias.includes(term) || term.includes(alias)))
  const brandMatch = productTerms.some((term) => fields.brand && (fields.brand.includes(term) || term.includes(fields.brand)))
  const categoryMatch = productTerms.some((term) => fields.category.includes(term) || term.includes(fields.category))
  const textMatch = productTerms.some((term) => text.includes(term))

  let score = 0
  if (exactBrand && exactProduct) score += 1000
  if (exactBrand || brandMatch) score += 700
  if (exactProduct) score += 600
  if (isBrandedImage(item)) score += 250
  if (getBrandPriorityScore(item, query) >= 80) score += 200
  if (aliasMatch) score += 180
  if (categoryMatch) score += 100
  if (textMatch) score += 45
  score += getBrandPriorityScore(item, query)
  score += Math.round(getFmcgPriorityScore(item, query, options.category) / 3)
  if (item.source === "upload" && options.source === "upload") score += 120
  if (item.source === "system") score += 20
  if (isGenericImage(item) && isPackagedFmcgQuery(query, item.category)) score -= 150
  if (options.brandPriority === "generic-only" && !isGenericImage(item)) score -= 1000

  return { score, matched: !query || score > 130 || textMatch || aliasMatch || brandMatch || categoryMatch || exactProduct }
}

export function searchImageBankItems<T extends SearchableImageBankItem>(items: T[], options: SearchImageBankOptions = {}): T[] {
  const query = normalizeImageBankQuery(options.query)
  const normalizedCategory = normalizeImageBankQuery(options.category)
  const normalizedBrand = normalizeImageBankQuery(options.brand)
  const brandPriority = options.brandPriority ?? "branded-first"

  const sourceFiltered = items.filter((item) => {
    if (options.source === "system" && item.source !== "system") return false
    if (options.source === "upload" && item.source !== "upload") return false
    if (brandPriority === "generic-only" && !isGenericImage(item)) return false
    if (normalizedCategory && normalizeImageBankQuery(item.category) !== normalizedCategory) return false
    if (normalizedBrand && normalizeImageBankQuery(item.brand) !== normalizedBrand) return false
    return true
  })

  const scored = sourceFiltered
    .map((item) => ({ item, ...scoreItem(item, { ...options, query, brandPriority }) }))
    .filter((entry) => entry.matched)

  if (query) {
    const fuse = new Fuse(sourceFiltered, {
      threshold: 0.32,
      ignoreLocation: true,
      minMatchCharLength: 2,
      includeScore: true,
      keys: [
        { name: "display_name", weight: 0.35 },
        { name: "canonical_name", weight: 0.25 },
        { name: "brand", weight: 0.18 },
        { name: "aliases", weight: 0.15 },
        { name: "category", weight: 0.07 },
      ],
    })
    const existing = new Set(scored.map((entry) => entry.item.id))
    for (const result of fuse.search(query)) {
      if (existing.has(result.item.id)) continue
      const fuzzyScore = Math.round((1 - (result.score ?? 1)) * 120)
      if (fuzzyScore > 45) scored.push({ item: result.item, score: fuzzyScore, matched: true })
    }
  }

  const sortedByPriority = sortImageBankResults(
    scored.map((entry) => entry.item),
    query,
    { source: options.source, category: options.category, brand: options.brand, brandPriority }
  )
  const scoreMap = new Map(scored.map((entry) => [entry.item.id, entry.score]))
  return sortedByPriority.sort((a, b) => {
    if (query && !isPackagedFmcgQuery(query)) {
      const aFields = itemFieldText(a)
      const bFields = itemFieldText(b)
      const aExact =
        aFields.displayName === query ||
        aFields.canonicalName === query ||
        containsWholeTerm(aFields.displayName, query) ||
        containsWholeTerm(aFields.canonicalName, query)
      const bExact =
        bFields.displayName === query ||
        bFields.canonicalName === query ||
        containsWholeTerm(bFields.displayName, query) ||
        containsWholeTerm(bFields.canonicalName, query)
      if (aExact !== bExact) return bExact ? 1 : -1
    }
    const scoreDiff = (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0)
    if (Math.abs(scoreDiff) > 260) return scoreDiff
    return 0
  })
}

export function getSuggestedImageBankQueries(query: string) {
  const normalized = normalizeImageBankQuery(query)
  if (!normalized) return []
  const terms = getExpandedImageBankQueryTerms(normalized)
  return Array.from(new Set(terms.filter((term) => term.length > 2 && term !== normalized))).slice(0, 6)
}

export function buildPopularImageBank<T extends SearchableImageBankItem>(items: T[]): PopularImageBankGroup<T>[] {
  const used = new Set<string>()
  return POPULAR_GROUPS.map((group) => {
    const groupItems = searchImageBankItems(items, { query: group.terms.join(" "), brandPriority: "branded-first" })
      .filter((item) => {
        const text = allItemText(item)
        return group.terms.some((term) => text.includes(normalizeImageBankQuery(term)))
      })
      .filter((item) => {
        if (used.has(item.id)) return false
        used.add(item.id)
        return true
      })
      .slice(0, 24)
    return { label: group.label, items: groupItems }
  }).filter((group) => group.items.length > 0)
}
