export type ImageBankSource = "system" | "upload"

export type BrandPriorityFilter = "branded-first" | "all" | "generic-only"

export interface ImageBankPriorityAsset {
  id?: string
  canonical_name?: string | null
  display_name?: string | null
  name?: string | null
  brand?: string | null
  category?: string | null
  subcategory?: string | null
  pack_size?: string | null
  aliases?: string[] | null
  search_keywords?: string[] | null
  search_text?: string | null
  quality_score?: number | null
  is_popular_fmcg?: boolean | null
  source?: ImageBankSource
  created_at?: string | null
}

export type ImageBankPriorityMeta = {
  brand?: string | null
  is_branded?: boolean
  is_generic?: boolean
  is_popular_fmcg?: boolean
  brand_priority_score?: number
  category_priority_score?: number
  search_keywords?: string[]
  aliases?: string[]
}

export interface ImageBankSortFilters {
  source?: "all" | "system" | "upload" | "needs_details"
  category?: string
  brand?: string
  brandPriority?: BrandPriorityFilter
}

export const POPULAR_FMCG_PRIORITY: Record<string, number> = {
  "tata tea": 100,
  "brooke bond": 98,
  "red label": 98,
  "taj mahal": 94,
  nescafe: 92,
  bru: 90,
  aashirvaad: 100,
  fortune: 96,
  "india gate": 92,
  daawat: 90,
  "tata salt": 90,
  mawana: 84,
  saffola: 100,
  dhara: 90,
  gemini: 88,
  amul: 98,
  "mother dairy": 88,
  britannia: 96,
  "go cheese": 84,
  "parle g": 100,
  "parle-g": 100,
  parle: 92,
  sunfeast: 94,
  "good day": 92,
  marie: 88,
  haldiram: 96,
  bingo: 90,
  lays: 90,
  "lay s": 90,
  kurkure: 90,
  maggi: 98,
  "top ramen": 90,
  yippee: 88,
  "coca cola": 94,
  "coca-cola": 94,
  pepsi: 92,
  "7up": 90,
  sprite: 90,
  frooti: 88,
  maaza: 88,
  bournvita: 90,
  horlicks: 88,
  catch: 94,
  everest: 94,
  mdh: 92,
  badshah: 86,
  "surf excel": 100,
  surf: 96,
  ariel: 94,
  tide: 92,
  rin: 88,
  vim: 94,
  harpic: 94,
  lizol: 90,
  dettol: 90,
  colgate: 94,
  pepsodent: 88,
  nivea: 90,
  "head shoulders": 94,
  "head and shoulders": 94,
  "clinic plus": 90,
  dove: 90,
  lifebuoy: 88,
  lux: 86,
  dabur: 96,
  patanjali: 86,
  zandu: 84,
}

const PACKAGED_FMCG_TERMS = [
  "biscuit",
  "biscuits",
  "cookie",
  "cookies",
  "snacks",
  "namkeen",
  "tea",
  "coffee",
  "oil",
  "ghee",
  "masala",
  "spice",
  "spices",
  "noodles",
  "ramen",
  "beverage",
  "beverages",
  "soft drink",
  "cold drink",
  "cola",
  "shampoo",
  "soap",
  "detergent",
  "toothpaste",
  "honey",
  "dairy",
  "atta",
]

const NATURALLY_UNBRANDED_TERMS = [
  "fruit",
  "fruits",
  "vegetable",
  "vegetables",
  "tomato",
  "potato",
  "onion",
  "grains",
  "dal",
  "pulses",
  "eggs",
  "meat",
  "fish",
  "bakery",
]

const GENERIC_MARKERS = ["generic", "unbranded", "loose", "plain", "spice bowl", "powder bowl"]

function normalize(value: string | null | undefined) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function assetText(asset: ImageBankPriorityAsset) {
  return normalize(
    [
      asset.display_name,
      asset.name,
      asset.canonical_name,
      asset.brand,
      asset.category,
      asset.subcategory,
      asset.pack_size,
      asset.search_text,
      ...(asset.aliases ?? []),
      ...(asset.search_keywords ?? []),
    ].join(" ")
  )
}

function priorityBrandEntries(asset: ImageBankPriorityAsset) {
  const text = assetText(asset)
  const brand = normalize(asset.brand)
  return Object.entries(POPULAR_FMCG_PRIORITY).filter(([term]) => brand.includes(normalize(term)) || text.includes(normalize(term)))
}

export function isBrandedImage(asset: ImageBankPriorityAsset) {
  if (asset.brand?.trim()) return true
  return priorityBrandEntries(asset).length > 0
}

export function isGenericImage(asset: ImageBankPriorityAsset) {
  const text = assetText(asset)
  if (GENERIC_MARKERS.some((marker) => text.includes(marker))) return true
  return !isBrandedImage(asset)
}

export function isPackagedFmcgQuery(query?: string | null, category?: string | null) {
  const text = normalize([query, category].filter(Boolean).join(" "))
  if (!text) return false
  if (NATURALLY_UNBRANDED_TERMS.some((term) => text.includes(term)) && !PACKAGED_FMCG_TERMS.some((term) => text.includes(term))) {
    return false
  }
  return PACKAGED_FMCG_TERMS.some((term) => text.includes(term))
}

export function getBrandPriorityScore(asset: ImageBankPriorityAsset, query = "") {
  const normalizedQuery = normalize(query)
  let score = isBrandedImage(asset) ? 40 : 0
  for (const [term, value] of priorityBrandEntries(asset)) {
    score = Math.max(score, value)
    if (normalizedQuery && normalize(term).includes(normalizedQuery)) score += 120
    if (normalizedQuery && normalizedQuery.includes(normalize(term))) score += 140
  }
  return score
}

export function getFmcgPriorityScore(asset: ImageBankPriorityAsset, query = "", category = "") {
  const text = assetText(asset)
  const categoryText = normalize([asset.category, category].filter(Boolean).join(" "))
  const queryText = normalize(query)
  const categories: Array<[string, number]> = [
    ["atta flour wheat", 95],
    ["rice grains basmati", 92],
    ["dal pulses", 90],
    ["sugar salt", 88],
    ["oil ghee", 94],
    ["tea coffee", 94],
    ["biscuits cookies", 92],
    ["noodles pasta ramen", 90],
    ["namkeen snacks chips", 88],
    ["soft drinks juices beverages cola", 88],
    ["dairy milk butter cheese", 86],
    ["masala spices", 88],
    ["cleaning detergent dishwash", 88],
    ["personal care shampoo soap toothpaste", 86],
  ]

  let score = getBrandPriorityScore(asset, query)
  for (const [terms, value] of categories) {
    const termList = terms.split(" ")
    if (termList.some((term) => categoryText.includes(term) || text.includes(term))) score += value
    if (queryText && termList.some((term) => queryText.includes(term))) score += 20
  }
  return score
}

export function getImageBankPriorityMeta(asset: ImageBankPriorityAsset, query = "", category = ""): ImageBankPriorityMeta {
  const brandPriorityScore = getBrandPriorityScore(asset, query)
  const categoryPriorityScore = getFmcgPriorityScore(asset, query, category)
  return {
    brand: asset.brand ?? null,
    is_branded: isBrandedImage(asset),
    is_generic: isGenericImage(asset),
    is_popular_fmcg: Boolean(asset.is_popular_fmcg) || brandPriorityScore >= 80 || categoryPriorityScore >= 120,
    brand_priority_score: brandPriorityScore,
    category_priority_score: categoryPriorityScore,
    search_keywords: asset.search_keywords ?? [],
    aliases: asset.aliases ?? [],
  }
}

export function sortImageBankResults<T extends ImageBankPriorityAsset>(results: T[], query = "", filters: ImageBankSortFilters = {}) {
  const packaged = isPackagedFmcgQuery(query, filters.category)
  const normalizedBrand = normalize(filters.brand)
  const normalizedCategory = normalize(filters.category)

  return [...results].sort((a, b) => {
    const aMeta = getImageBankPriorityMeta(a, query, filters.category)
    const bMeta = getImageBankPriorityMeta(b, query, filters.category)
    const aText = assetText(a)
    const bText = assetText(b)

    const scoreFor = (asset: T, meta: ImageBankPriorityMeta, text: string) => {
      let score = 0
      score += meta.brand_priority_score ?? 0
      score += meta.category_priority_score ?? 0
      if (meta.is_branded && filters.brandPriority !== "all") score += 250
      if (meta.is_popular_fmcg) score += 200
      if (normalizedBrand && normalize(asset.brand).includes(normalizedBrand)) score += 180
      if (normalizedCategory && normalize(asset.category).includes(normalizedCategory)) score += 100
      if (filters.source === "upload" && asset.source === "upload") score += 160
      if (filters.source === "system" && asset.source === "system") score += 120
      if (asset.source === "system") score += 30
      if (meta.is_generic && packaged) score -= 150
      if (filters.brandPriority === "generic-only" && !meta.is_generic) score -= 1000
      if (filters.brandPriority === "branded-first" && meta.is_generic) score -= 60
      if (text.includes("transparent")) score += 10
      return score
    }

    const aScore = scoreFor(a, aMeta, aText)
    const bScore = scoreFor(b, bMeta, bText)
    if (aScore !== bScore) return bScore - aScore

    // Higher curated quality_score wins before falling back to recency/name.
    const aQuality = typeof a.quality_score === "number" ? a.quality_score : 0
    const bQuality = typeof b.quality_score === "number" ? b.quality_score : 0
    if (aQuality !== bQuality) return bQuality - aQuality

    const aDate = Date.parse(a.created_at ?? "")
    const bDate = Date.parse(b.created_at ?? "")
    if (Number.isFinite(aDate) && Number.isFinite(bDate) && aDate !== bDate) return bDate - aDate

    return normalize(a.display_name ?? a.name ?? a.canonical_name).localeCompare(
      normalize(b.display_name ?? b.name ?? b.canonical_name)
    )
  })
}
