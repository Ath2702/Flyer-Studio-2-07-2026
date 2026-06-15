export const E2E_PREFIX_ROOT = "E2E_ALPHENTA"

export type E2EProductInput = {
  name: string
  sku: string
  sale_price: number
  regular_price: number
  category: string
  unit: string
}

export type E2ETestData = {
  prefix: string
  slug: string
  password: string
  email: string
  alternateEmail: string
  storeName: string
  updatedStoreName: string
  storePhone: string
  storeWhatsApp: string
  storeAddress: string
  brandPrimaryColor: string
  brandAccentColor: string
  products: E2EProductInput[]
  basketTitle: string
  secondBasketTitle: string
  flyerTitle: string
  aiPrompt: string
}

export function createE2EPrefix(now = Date.now()) {
  return `${E2E_PREFIX_ROOT}_${now}`
}

function toSlug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
}

export function makeE2ETestData(prefix = createE2EPrefix()): E2ETestData {
  const slug = toSlug(prefix)
  const mailSafe = slug.replace(/-/g, ".")

  return {
    prefix,
    slug,
    password: "AlphentaE2E!234",
    email: `e2e+${mailSafe}@example.test`,
    alternateEmail: `e2e+${mailSafe}.other@example.test`,
    storeName: `${prefix} Market`,
    updatedStoreName: `${prefix} Fresh Mart`,
    storePhone: "02041234567",
    storeWhatsApp: "+91 9876543210",
    storeAddress: `${prefix} Test Market Road, Pune 411001`,
    brandPrimaryColor: "#0f766e",
    brandAccentColor: "#facc15",
    products: [
      {
        name: `${prefix} Aashirvaad Atta 5kg`,
        sku: `${prefix}-ATTA-5KG`,
        sale_price: 250,
        regular_price: 310,
        category: "atta-flour",
        unit: "5 kg",
      },
      {
        name: `${prefix} Basmati Rice 5kg`,
        sku: `${prefix}-RICE-5KG`,
        sale_price: 399,
        regular_price: 470,
        category: "daily-staples",
        unit: "5 kg",
      },
      {
        name: `${prefix} Toor Dal 1kg`,
        sku: `${prefix}-DAL-1KG`,
        sale_price: 145,
        regular_price: 175,
        category: "daily-staples",
        unit: "1 kg",
      },
      {
        name: `${prefix} Sunflower Oil 1L`,
        sku: `${prefix}-OIL-1L`,
        sale_price: 135,
        regular_price: 165,
        category: "oil-ghee",
        unit: "1 L",
      },
    ],
    basketTitle: `${prefix} Daily Staples Basket`,
    secondBasketTitle: `${prefix} Reuse Price Basket`,
    flyerTitle: `${prefix} Daily Staples Flyer`,
    aiPrompt: "weekend offer on daily staple",
  }
}
