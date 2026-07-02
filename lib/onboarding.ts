export const ONBOARDING_TERMS_VERSION = "2026-01"
export const ONBOARDING_PRIVACY_VERSION = "2026-01"

export const INDIA_STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
] as const

export const STORE_CATEGORIES = [
  "Automotive",
  "Bakery/Cafe",
  "Clothing Store",
  "Cosmetics",
  "Electronics Store",
  "Fish/Meat Store",
  "Footwear",
  "Furniture Store",
  "Gift shops",
  "Hardware Store",
  "Hypermarket",
  "Jewelry Store",
  "Medical Store",
  "Optical / Eyewear",
  "Pet Store",
  "Restaurant",
  "Sports",
  "Stationary",
  "Supermarket",
  "Toy Store",
] as const

export type StoreOnboardingInput = {
  storeName?: unknown
  mobile?: unknown
  countryCode?: unknown
  state?: unknown
  storeCategory?: unknown
  acceptedTerms?: unknown
  acceptedPrivacy?: unknown
}

export type StoreOnboardingValue = {
  storeName: string
  mobile: string
  countryCode: "IN"
  state: string
  storeCategory: string | null
}

export type StoreOnboardingErrors = Partial<Record<
  "storeName" | "mobile" | "countryCode" | "state" | "acceptedTerms" | "acceptedPrivacy",
  string
>>

export type StoreOnboardingRow = {
  name?: string | null
  whatsapp_number?: string | null
  phone?: string | null
  country_code?: string | null
  state?: string | null
  terms_accepted_at?: string | null
  privacy_accepted_at?: string | null
  onboarding_completed_at?: string | null
}

function clean(value: unknown) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : ""
}

function isKnownIndiaState(value: string) {
  return (INDIA_STATES as readonly string[]).includes(value)
}

function validCategory(value: string) {
  return (STORE_CATEGORIES as readonly string[]).includes(value)
}

export function normalizeIndianMobile(value: unknown) {
  const digits = clean(value).replace(/\D/g, "")
  const tenDigit = digits.length === 12 && digits.startsWith("91")
    ? digits.slice(2)
    : digits.length === 10
      ? digits
      : ""

  if (!/^[6-9]\d{9}$/.test(tenDigit)) return null
  return `+91 ${tenDigit}`
}

export function sanitizeIndianMobileInput(value: unknown) {
  const digits = clean(value).replace(/\D/g, "")
  const localDigits = digits.length > 10 && digits.startsWith("91") ? digits.slice(2) : digits
  return localDigits.slice(0, 10)
}

export function validateStoreOnboardingInput(input: StoreOnboardingInput):
  | { ok: true; value: StoreOnboardingValue }
  | { ok: false; errors: StoreOnboardingErrors } {
  const errors: StoreOnboardingErrors = {}
  const storeName = clean(input.storeName)
  const mobile = normalizeIndianMobile(input.mobile)
  const countryCode = clean(input.countryCode).toUpperCase()
  const state = clean(input.state)
  const category = clean(input.storeCategory)

  if (storeName.length < 2) {
    errors.storeName = "Enter your store name."
  }
  if (!mobile) {
    errors.mobile = "Enter a valid 10 digit Indian mobile number."
  }
  if (countryCode !== "IN") {
    errors.countryCode = "Country must be India."
  }
  if (!isKnownIndiaState(state)) {
    errors.state = "Select your store state."
  }
  if (input.acceptedTerms !== true) {
    errors.acceptedTerms = "Accept the Terms & Conditions to continue."
  }
  if (input.acceptedPrivacy !== true) {
    errors.acceptedPrivacy = "Accept the Privacy Policy to continue."
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    value: {
      storeName,
      mobile: mobile as string,
      countryCode: "IN",
      state,
      storeCategory: validCategory(category) ? category : null,
    },
  }
}

export function isStoreOnboardingComplete(row?: StoreOnboardingRow | null) {
  if (!row) return false
  const storeName = clean(row.name)
  const state = clean(row.state)
  const contact = normalizeIndianMobile(row.whatsapp_number) ?? normalizeIndianMobile(row.phone)

  return Boolean(
    storeName &&
    storeName.toLowerCase() !== "my store" &&
    contact &&
    clean(row.country_code).toUpperCase() === "IN" &&
    isKnownIndiaState(state) &&
    row.terms_accepted_at &&
    row.privacy_accepted_at &&
    row.onboarding_completed_at
  )
}
