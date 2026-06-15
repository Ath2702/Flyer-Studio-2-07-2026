import { getDefaultDateRange, makeDefaultProductState, SHELFSNAP_BRAND } from "@/lib/flyer"
import { getProductImageUrl } from "@/lib/sample-images"
import { getTemplateBySlug, sampleTemplates } from "@/lib/sample-templates"
import type { Flyer, ImageBankItem, Product, StoreProfile, TemplateDefinition } from "@/lib/types"

export const demoStore: StoreProfile = {
  id: "store-demo",
  name: "GreenBasket Supermarket",
  name_mr: "ग्रीनबास्केट सुपरमार्केट",
  tagline: "Fresh deals every week",
  tagline_mr: "दर आठवड्याला ताज्या ऑफर्स",
  logo_url: null,
  logo_alignment: "left",
  logo_size: "medium",
  show_logo: true,
  brand_primary_color: SHELFSNAP_BRAND.red,
  brand_accent_color: SHELFSNAP_BRAND.warmGold,
  whatsapp_number: "+919876543210",
  address: "MG Road, Bengaluru, Karnataka",
  address_mr: "एमजी रोड, बेंगळुरू, कर्नाटक",
  currency: "INR",
  price_code: "MRP",
  default_paper_size: "A4",
  default_language: "en",
}

export const templateDefinitions: TemplateDefinition[] = sampleTemplates

export const imageBank: ImageBankItem[] = [
  ["tomato", "Tomato", "fruits", ["tamatar", "tomatoes", "tomato 1kg", "tamaatar"], null, "#f87171"],
  ["onion", "Onion", "vegetables", ["pyaz", "onions", "onion 1kg"], null, "#d8b4fe"],
  ["potato", "Potato", "vegetables", ["aloo", "potatoes", "potato 1kg"], null, "#fde68a"],
  ["capsicum", "Capsicum", "vegetables", ["shimla mirch", "bell pepper"], null, "#86efac"],
  ["carrot", "Carrot", "vegetables", ["gajar", "carrots"], null, "#fdba74"],
  ["cabbage", "Cabbage", "vegetables", ["patta gobi", "cabbage 1kg"], null, "#bbf7d0"],
  ["cucumber", "Cucumber", "vegetables", ["kheera", "cucumber 1kg"], null, "#a7f3d0"],
  ["banana", "Banana", "fruits", ["kela", "bananas"], null, "#fde047"],
  ["apple", "Apple", "fruits", ["seb", "apples"], null, "#fb7185"],
  ["watermelon", "Watermelon", "fruits", ["tarbooz", "water melon"], null, "#fca5a5"],
  ["amul-butter-500g", "Amul Butter 500g", "dairy", ["amul butter", "butter 500g", "amul makhan"], "Amul", "#fef3c7"],
  ["amul-milk-1l", "Amul Milk 1L", "dairy", ["amul milk", "doodh", "milk 1 litre"], "Amul", "#bfdbfe"],
  ["paneer-200g", "Paneer 200g", "dairy", ["paneer", "cottage cheese"], null, "#fff7ed"],
  ["curd-500g", "Curd 500g", "dairy", ["dahi", "curd cup", "yogurt"], null, "#e0f2fe"],
  ["basmati-rice-5kg", "Basmati Rice 5kg", "staples", ["rice 5kg", "chawal", "basmati"], null, "#f5f5f4"],
  ["atta-5kg", "Atta 5kg", "staples", ["wheat flour", "aata", "chakki atta"], null, "#fed7aa"],
  ["sugar-1kg", "Sugar 1kg", "staples", ["chini", "white sugar"], null, "#f8fafc"],
  ["salt-1kg", "Salt 1kg", "staples", ["namak", "iodized salt"], null, "#e2e8f0"],
  ["sunflower-oil-1l", "Sunflower Oil 1L", "oil", ["sunflower oil", "cooking oil"], null, "#fde68a"],
  ["mustard-oil-1l", "Mustard Oil 1L", "oil", ["sarson tel", "mustard oil"], null, "#facc15"],
  ["tata-tea-500g", "Tata Tea 500g", "beverages", ["chai patti", "tea 500g"], "Tata", "#fecaca"],
  ["nescafe-100g", "Nescafe 100g", "beverages", ["coffee", "instant coffee"], "Nescafe", "#c4b5fd"],
  ["maggi-noodles", "Maggi Noodles", "snacks", ["maggi", "instant noodles"], "Maggi", "#fde047"],
  ["lays-classic", "Lay's Classic", "snacks", ["lays chips", "potato chips"], "Lay's", "#fef08a"],
  ["kurkure", "Kurkure", "snacks", ["kurkure masala", "namkeen"], "Kurkure", "#fed7aa"],
  ["dairy-milk", "Dairy Milk", "snacks", ["cadbury", "chocolate"], "Cadbury", "#ddd6fe"],
  ["coca-cola", "Coca-Cola", "beverages", ["coke", "cola"], "Coca-Cola", "#fecaca"],
  ["pepsi", "Pepsi", "beverages", ["pepsi cola", "cold drink"], "Pepsi", "#bfdbfe"],
  ["7up", "7up", "beverages", ["seven up", "7up 250ml", "7up bottle"], "7up", "#bbf7d0"],
  ["surf-excel-1kg", "Surf Excel 1kg", "household", ["detergent", "surf excel"], "Surf Excel", "#bae6fd"],
  ["vim-bar", "Vim Bar", "household", ["dishwash bar", "vim soap"], "Vim", "#bef264"],
  ["harpic-1l", "Harpic 1L", "household", ["toilet cleaner", "harpic"], "Harpic", "#bfdbfe"],
  ["colgate-200g", "Colgate 200g", "personal-care", ["toothpaste", "colgate"], "Colgate", "#fecaca"],
  ["dettol-soap", "Dettol Soap", "personal-care", ["soap", "dettol"], "Dettol", "#bbf7d0"],
  ["salmon-fillet", "Salmon Fillet", "seafood", ["fish", "salmon", "fresh fish"], null, "#fda4af"],
  ["eggs-tray-30", "Eggs Tray 30", "dairy", ["anda", "eggs 30", "egg tray"], null, "#fef3c7"],
].map(([canonical_name, display_name, category, aliases, brand]) => ({
  id: `bank-${canonical_name}`,
  canonical_name: String(canonical_name),
  display_name: String(display_name),
  category: String(category),
  image_url: getProductImageUrl(String(display_name)),
  aliases: aliases as string[],
  brand: brand ? String(brand) : null,
  variants:
    canonical_name === "7up"
      ? [
          { name: "7up 250ml", image_url: getProductImageUrl("7up 250ml bottle") },
          { name: "7up 750ml", image_url: getProductImageUrl("7up 750ml bottle") },
          { name: "7up 2L", image_url: getProductImageUrl("7up 2 litre bottle") },
        ]
      : [],
}))

const sampleProductRows = [
  { slug: "fresh-tomato", name: "Fresh Tomato", name_mr: "ताजे टमाटर", category: "vegetables", regular: 60, sale: 45, unit: "1 kg", unit_mr: "1 किलो", sku: "TOMATO", imagePrompt: "Fresh Tomato" },
  { slug: "onion", name: "Onion", name_mr: "कांदा", category: "vegetables", regular: 48, sale: 34, unit: "1 kg", unit_mr: "1 किलो", sku: "ONION", imagePrompt: "Onion" },
  { slug: "potato", name: "Potato", name_mr: "बटाटा", category: "vegetables", regular: 36, sale: 25, unit: "1 kg", unit_mr: "1 किलो", sku: "POTATO", imagePrompt: "Potato" },
  { slug: "amul-butter", name: "Amul Butter", name_mr: "Amul बटर", category: "dairy", regular: 295, sale: 265, unit: "500 g", unit_mr: "500 ग्रॅम", sku: "AMUL-BUTTER", imagePrompt: "Amul Butter" },
  { slug: "amul-gold-milk", name: "Amul Gold Milk", name_mr: "Amul गोल्ड दूध", category: "dairy", regular: 70, sale: 65, unit: "1 L", unit_mr: "1 लिटर", sku: "AMUL-MILK-1L", imagePrompt: "Amul Gold Milk carton" },
  { slug: "paneer-200g", name: "Paneer 200g", name_mr: "पनीर", category: "dairy", regular: 110, sale: 92, unit: "200 g", unit_mr: "200 ग्रॅम", sku: "PANEER-200G", imagePrompt: "Paneer block 200g" },
  { slug: "basmati-rice", name: "Basmati Rice", name_mr: "बासमती तांदूळ", category: "staples", regular: 760, sale: 649, unit: "5 kg", unit_mr: "5 किलो", sku: "BASMATI-RICE", imagePrompt: "Basmati Rice bag 5kg" },
  { slug: "atta-5kg", name: "Atta 5kg", name_mr: "गव्हाचे पीठ", category: "staples", regular: 340, sale: 299, unit: "5 kg", unit_mr: "5 किलो", sku: "ATTA-5KG", imagePrompt: "Wheat Atta flour bag 5kg" },
  { slug: "sunflower-oil", name: "Sunflower Oil", name_mr: "सूर्यफूल तेल", category: "oil", regular: 190, sale: 164, unit: "1 L", unit_mr: "1 लिटर", sku: "SUNFLOWER-OIL", imagePrompt: "Sunflower Oil bottle 1 litre" },
  { slug: "maggi-noodles", name: "Maggi Noodles", name_mr: "Maggi नूडल्स", category: "snacks", regular: 56, sale: 48, unit: "pack", unit_mr: "पॅक", sku: "MAGGI-NOODLES", imagePrompt: "Maggi 2-minute noodles pack" },
  { slug: "lays-classic", name: "Lay's Classic", name_mr: "Lay's क्लासिक", category: "snacks", regular: 40, sale: 32, unit: "pack", unit_mr: "पॅक", sku: "LAYS-CLASSIC", imagePrompt: "Lays classic salted chips pack" },
  { slug: "coca-cola", name: "Coca-Cola", name_mr: "Coca-Cola", category: "beverages", regular: 45, sale: 39, unit: "750 ml", unit_mr: "750 मिली", sku: "COCA-COLA", imagePrompt: "Coca Cola bottle 750ml" },
  { slug: "surf-excel", name: "Surf Excel", name_mr: "Surf Excel", category: "household", regular: 250, sale: 219, unit: "1 kg", unit_mr: "1 किलो", sku: "SURF-EXCEL", imagePrompt: "Surf Excel detergent pack 1kg" },
  { slug: "harpic-1l", name: "Harpic 1L", name_mr: "Harpic", category: "household", regular: 215, sale: 184, unit: "1 L", unit_mr: "1 लिटर", sku: "HARPIC-1L", imagePrompt: "Harpic toilet cleaner 1 litre" },
  { slug: "colgate-200g", name: "Colgate 200g", name_mr: "Colgate", category: "personal", regular: 150, sale: 129, unit: "200 g", unit_mr: "200 ग्रॅम", sku: "COLGATE-200G", imagePrompt: "Colgate toothpaste 200g tube" },
  { slug: "eggs-tray-30", name: "Eggs Tray (30)", name_mr: "अंडी ट्रे", category: "dairy", regular: 210, sale: 179, unit: "30 pcs", unit_mr: "30 नग", sku: "EGGS-TRAY-30", imagePrompt: "Tray of 30 white eggs" },
  { slug: "banana", name: "Banana", name_mr: "केळी", category: "fruits", regular: 60, sale: 49, unit: "1 dozen", unit_mr: "1 डझन", sku: "BANANA", imagePrompt: "Bunch of yellow bananas" },
  { slug: "apple", name: "Apple", name_mr: "सफरचंद", category: "fruits", regular: 180, sale: 149, unit: "1 kg", unit_mr: "1 किलो", sku: "APPLE", imagePrompt: "Red apple single fruit" },
  { slug: "watermelon", name: "Watermelon", name_mr: "कलिंगड", category: "fruits", regular: 50, sale: 35, unit: "1 kg", unit_mr: "1 किलो", sku: "WATERMELON", imagePrompt: "Whole watermelon green" },
  { slug: "salmon-fillet", name: "Salmon Fillet", name_mr: "सॅल्मन फिश", category: "seafood", regular: 599, sale: 499, unit: "500 g", unit_mr: "500 ग्रॅम", sku: "SALMON", imagePrompt: "Fresh raw salmon fillet 500g" },
] as const

export const sampleProducts: Product[] = sampleProductRows.map(({ slug, name, name_mr, category, regular, sale, unit, unit_mr, sku, imagePrompt }, index) => {
  return {
    id: `prod-${slug}`,
    store_id: demoStore.id,
    name,
    name_mr,
    sku,
    category,
    regular_price: regular,
    sale_price: sale,
    unit,
    unit_mr,
    image_url: getProductImageUrl(imagePrompt),
    image_source: "sample",
    is_custom_image: false,
    updated_at: new Date(Date.now() - index * 3_600_000).toISOString(),
  }
})

export function createDemoFlyer(templateSlug = "weekend-big-deals", id = "demo-flyer") {
  const template = getTemplateBySlug(templateSlug) ?? templateDefinitions[0]
  // Marathi template variants open the flyer in Marathi (hero, copy, footer labels).
  const lang = template.language ?? "en"
  const dateRange = getDefaultDateRange(new Date("2026-06-07T00:00:00.000Z"))
  const products = sampleProducts.slice(0, template.product_slots)
  const productStates = products.map((product, index) => makeDefaultProductState(product.id, index))
  const flyer: Flyer = {
    id,
    store_id: demoStore.id,
    template_slug: template.slug,
    title: template.title ?? `${template.name} - This Week`,
    ...dateRange,
    paper_size: "A4",
    primary_color: template.color_palette.primary ?? demoStore.brand_primary_color,
    accent_color: template.color_palette.accent ?? demoStore.brand_accent_color,
    price_text_color: "#ffffff",
    mrp_text_color: "#111111",
    price_container_hue: 0,
    mrp_container_hue: 0,
    pricing_container_size_pct: 0,
    offer_badge_size_pct: 0,
    product_name_font_size_pct: 0,
    product_states: productStates,
    grid_layout: null,
    editable_text_overrides: {
      title: template.title ?? template.name,
      subhead: template.subtitle ?? template.description,
    },
    language: lang,
    copyOverrides: {
      [`${lang}:hero.offerDate`]: `${dateRange.valid_from} - ${dateRange.valid_to}`,
    },
    header_image_url: template.hero_image_url,
    header_background_color: template.color_palette.primary ?? demoStore.brand_primary_color,
    show_date_container: true,
    terms_background_color: "#f7c948",
    zones: {
      ...template.defaultZones,
      language: lang,
      copyOverrides: {
        ...template.defaultZones.copyOverrides,
        [`${lang}:hero.offerDate`]: `${dateRange.valid_from} - ${dateRange.valid_to}`,
      },
      templateSlug: template.slug,
      hero: {
        ...template.defaultZones.hero,
        offerDate: `${dateRange.valid_from} - ${dateRange.valid_to}`,
        date_container: {
          ...(template.defaultZones.hero.date_container ?? {
            enabled: template.defaultZones.hero.show_date_badge ?? template.defaultZones.hero.dateBadgeVisible,
            position: "bottom-center",
            background_color: template.defaultZones.hero.dateBadgeColor,
            text_color: "#111827",
            radius: 999,
            opacity: 1,
            font_size: 14,
          }),
          text: `${dateRange.valid_from} - ${dateRange.valid_to}`,
        },
      },
      productGrid: {
        ...template.defaultZones.productGrid,
        productCount: productStates.length,
        productIds: productStates.map((state) => state.productId),
      },
    },
    png_url: null,
    pdf_url: null,
    status: "draft",
  }
  return flyer
}

export const sampleFlyers: Flyer[] = [
  createDemoFlyer("weekend-big-deals", "demo-flyer"),
  { ...createDemoFlyer("fresh-today", "fresh-demo"), title: "Fresh Produce Friday", status: "published" },
]
