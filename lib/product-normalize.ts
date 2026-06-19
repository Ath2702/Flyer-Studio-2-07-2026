// Deterministic product-name normalization for inventory price memory and CSV
// import matching. No AI: pure string normalization + token comparison so the
// same product typed slightly differently ("Parle-G 800 g" vs "PARLE G 800GM")
// resolves to the same inventory item.

// Words that describe packaging rather than product identity. Dropped before
// token comparison so "Parle G Big Pack 800g" still matches "Parle-G 800g".
const NOISE_WORDS = new Set([
  "pack",
  "packs",
  "packet",
  "pkt",
  "pouch",
  "combo",
  "box",
  "jar",
  "bottle",
  "tin",
  "piece",
  "pieces",
  "pcs",
  "pc",
])

function isBlank(value: unknown): value is null | undefined | "" {
  return value === null || value === undefined || (typeof value === "string" && value.trim() === "")
}

/**
 * Normalize a raw product name into a comparable string:
 * lowercase, strip currency symbols, unify units (gm→g, ltr→l, etc.),
 * remove punctuation, and collapse whitespace.
 *
 * Pack sizes are squashed to a canonical "<number><unit>" token so
 * "800 g", "800g" and "800GM" all become "800g".
 */
export function normalizeProductName(raw: string | null | undefined): string {
  if (isBlank(raw)) return ""
  let s = String(raw).toLowerCase()

  // Strip currency markers (₹, Rs, Rs., INR).
  s = s.replace(/₹|\brs\.?\b|\binr\b/g, " ")

  // Unify quantity + unit spellings. Order matters: handle multi-letter units
  // (kg, ml) before single-letter ones (g, l) so we don't mangle them.
  s = s.replace(/(\d+(?:\.\d+)?)\s*(?:kgs|kg)\b/g, "$1kg")
  s = s.replace(/(\d+(?:\.\d+)?)\s*(?:milligrams|mg)\b/g, "$1mg")
  s = s.replace(/(\d+(?:\.\d+)?)\s*(?:grams|gram|gms|gm|g)\b/g, "$1g")
  s = s.replace(/(\d+(?:\.\d+)?)\s*(?:ml|millilitre|millilitres)\b/g, "$1ml")
  s = s.replace(/(\d+(?:\.\d+)?)\s*(?:ltr|litres|litre|liters|liter|l)\b/g, "$1l")

  // Remove anything that is not a letter, digit or space.
  s = s.replace(/[^a-z0-9\s]/g, " ")

  // Collapse whitespace.
  s = s.replace(/\s+/g, " ").trim()
  return s
}

export interface TokenizeOptions {
  dropNoise?: boolean
}

/** Split a normalized name into comparable tokens. */
export function normalizeTokens(raw: string | null | undefined, options: TokenizeOptions = {}): string[] {
  const normalized = normalizeProductName(raw)
  if (!normalized) return []
  let tokens = normalized.split(" ").filter(Boolean)
  if (options.dropNoise) {
    tokens = tokens.filter((token) => !NOISE_WORDS.has(token))
  }
  return tokens
}

/**
 * A stable matching key combining brand + name. Noise words are dropped so the
 * key stays focused on product identity. Used as a coarse grouping key.
 */
export function productMatchKey(name: string | null | undefined, brand?: string | null): string {
  const tokens = normalizeTokens(`${brand ?? ""} ${name ?? ""}`, { dropNoise: true })
  return tokens.join(" ")
}

/**
 * Decide whether two product names refer to the same item. Deterministic:
 * - exact normalized match, or
 * - one token set is a subset of the other (handles extra packaging words), or
 * - token overlap (Jaccard) of at least 0.6.
 */
export function namesMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  const tokensA = normalizeTokens(a, { dropNoise: true })
  const tokensB = normalizeTokens(b, { dropNoise: true })
  if (tokensA.length === 0 || tokensB.length === 0) return false

  const setA = new Set(tokensA)
  const setB = new Set(tokensB)
  const arrA = Array.from(setA)
  const arrB = Array.from(setB)
  if (arrA.length === arrB.length && arrA.every((token) => setB.has(token))) return true

  const [small, large] = arrA.length <= arrB.length ? [arrA, setB] : [arrB, setA]
  let overlap = 0
  small.forEach((token) => {
    if (large.has(token)) overlap += 1
  })

  // Subset match: every token of the shorter name appears in the longer one.
  if (overlap === small.length) return true

  // Otherwise require a strong overlap to avoid false positives.
  const union = new Set(arrA.concat(arrB)).size
  return union > 0 && overlap / union >= 0.6
}
