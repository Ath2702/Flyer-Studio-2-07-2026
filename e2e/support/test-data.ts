import fs from "node:fs";
import path from "node:path";

import type { FlyerZones, Product, StoreProfile, TemplateDefinition } from "@/lib/types";

export const STORE_PROFILE_KEY = "shelfsnap_store_profile_v1";
export const INVENTORY_PRODUCTS_KEY = "shelfsnap_inventory_products_v1";
export const LOCAL_IMAGES_KEY = "alphenta_local_images_v1";
export const AI_TEMPLATES_KEY = "ai_templates";

const E2E_TEMPLATE_STYLE = {
  primary_color: "#7c2d12",
  accent_color: "#facc15",
  price_badge_color: "#ed1648",
  discount_badge_bg: "#15803D",
  grid_border_color: "#f59e0b",
  grid_bg: "#fff7ed",
  card_bg: "#ffffff",
  footer_bg: "#7c2d12",
  footer_text_color: "#ffffff",
  footer_accent_color: "#facc15",
};

export function fixturePath(fileName: string) {
  return path.join(process.cwd(), "e2e", "fixtures", fileName);
}

export function fixtureDataUrl(fileName: string, mimeType = "image/png") {
  return `data:${mimeType};base64,${fs.readFileSync(fixturePath(fileName)).toString("base64")}`;
}

export const sampleStoreProfile: StoreProfile = {
  id: "e2e-store",
  name: "E2E Fresh Mart",
  name_mr: "ई2ई फ्रेश मार्ट",
  tagline: "Daily deals, clearly made",
  tagline_mr: "दररोज ताज्या ऑफर्स",
  logo_url: "",
  logo_alignment: "left",
  logo_size: "medium",
  show_logo: true,
  brand_primary_color: "#0f766e",
  brand_accent_color: "#f97316",
  whatsapp_number: "+919876543210",
  address: "18 Market Road, Pune",
  address_mr: "१८ मार्केट रोड, पुणे",
  currency: "INR",
  price_code: "MRP",
  default_paper_size: "A4",
  default_language: "en",
};

export const sampleProducts: Product[] = [
  {
    id: "e2e-rice",
    name: "E2E Basmati Rice",
    name_mr: "बासमती तांदूळ",
    sku: "E2E-RICE-5KG",
    category: "Staples",
    category_mr: "धान्य",
    regular_price: 699,
    sale_price: 549,
    unit: "5 kg",
    unit_mr: "5 किलो",
    image_url: "",
    image_source: "sample",
  },
  {
    id: "e2e-oil",
    name: "E2E Sunflower Oil",
    name_mr: "सूर्यफूल तेल",
    sku: "E2E-OIL-1L",
    category: "Staples",
    category_mr: "धान्य",
    regular_price: 185,
    sale_price: 149,
    unit: "1 l",
    unit_mr: "1 लि",
    image_url: "",
    image_source: "sample",
  },
  {
    id: "e2e-mango",
    name: "E2E Alphonso Mango",
    name_mr: "हापूस आंबा",
    sku: "E2E-MANGO-1KG",
    category: "Fruits",
    category_mr: "फळे",
    regular_price: 320,
    sale_price: 249,
    unit: "1 kg",
    unit_mr: "1 किलो",
    image_url: "",
    image_source: "sample",
  },
  {
    id: "e2e-tea",
    name: "E2E Tea Powder",
    name_mr: "चहा पावडर",
    sku: "E2E-TEA",
    category: "Beverages",
    category_mr: "पेय",
    regular_price: 175,
    sale_price: 139,
    unit: "500 g",
    unit_mr: "500 ग्रॅम",
    image_url: "",
    image_source: "sample",
  },
];

export function productsWithImages(imageUrl = fixtureDataUrl("sample-product.png")): Product[] {
  return sampleProducts.map((product) => ({ ...product, image_url: imageUrl }));
}

export function sampleLibraryImages(imageUrl = fixtureDataUrl("sample-product.png")) {
  return [
    {
      id: "e2e-library-product",
      display_name: "E2E Library Product",
      image_url: imageUrl,
      created_at: "2026-01-01T00:00:00.000Z",
      source: "library-upload",
    },
  ];
}

export function bilingualAiTemplate(imageUrl = fixtureDataUrl("sample-hero.png")): TemplateDefinition {
  const zones = bilingualZones(imageUrl);

  return {
    slug: "e2e-marathi-sale",
    name: "E2E Marathi Sale",
    name_mr: "ई2ई मराठी ऑफर",
    description: "Seeded bilingual template for language switching tests.",
    description_mr: "भाषा चाचणीसाठी तयार केलेला साचा.",
    title: "E2E MARATHI SALE",
    subtitle: "Fresh bilingual offers.",
    preview_image_url: imageUrl,
    hero_image_url: imageUrl,
    category: "festival",
    tags: ["e2e", "marathi"],
    product_slots: 4,
    supports_grid_edit: true,
    is_pro: false,
    badges: ["new"],
    sort_order: -2000,
    vibe: "Bilingual test",
    color_palette: {
      primary: "#7c2d12",
      accent: "#facc15",
    },
    style: E2E_TEMPLATE_STYLE,
    style_json: E2E_TEMPLATE_STYLE,
    hero_mode: "editable_overlay",
    show_logo_placeholder: true,
    show_headline_overlay: true,
    show_subheadline_overlay: true,
    show_date_badge: true,
    defaultCopy: {
      en: {
        "hero.headline": "E2E MARATHI SALE",
        "hero.subheadline": "Fresh bilingual offers for every shelf.",
        "hero.offerDate": "Valid this week",
        "hero.ctaLabel": "Shop today",
        "footer.contactLabel": "Contact Us",
        "footer.termsText": "Offers valid while stocks last.",
        "cta.visitToday": "Shop today",
      },
      mr: {
        "hero.headline": "ई2ई मराठी ऑफर",
        "hero.subheadline": "प्रत्येक शेल्फसाठी ताज्या ऑफर्स.",
        "hero.offerDate": "या आठवड्यात वैध",
        "hero.ctaLabel": "आज खरेदी करा",
        "footer.contactLabel": "संपर्क करा",
        "footer.termsText": "साठा असेपर्यंत ऑफर्स वैध.",
        "cta.visitToday": "आज खरेदी करा",
      },
    },
    supportedLanguages: ["en", "mr"],
    defaultZones: zones,
    is_ai: true,
  };
}

function bilingualZones(imageUrl: string): FlyerZones {
  return {
    language: "en",
    copyOverrides: {},
    templateSlug: "e2e-marathi-sale",
    hero: {
      hero_mode: "editable_overlay",
      show_logo_placeholder: true,
      show_headline_overlay: true,
      show_subheadline_overlay: true,
      show_date_badge: true,
      backgroundImage: imageUrl,
      headline: "E2E MARATHI SALE",
      subheadline: "Fresh bilingual offers for every shelf.",
      offerDate: "Valid this week",
      logoVisible: true,
      logoPosition: "top-left",
      logoSize: "medium",
      dateBadgeVisible: true,
      dateBadgeColor: "#facc15",
      overlayDarkness: 0.18,
      textColor: "#ffffff",
      textSize: "large",
      textAlign: "left",
    },
    productGrid: {
      columns: 4,
      productCount: 4,
      cardStyle: "boxed",
      priceBadgeStyle: "standard_retail",
      priceBadgeColor: "#ed1648",
      discountBadgeBg: "#15803D",
      gridBorderColor: "#f59e0b",
      priceBadgeSize: 0,
      productAreaBackground: "#fff7ed",
      cardBackground: "#ffffff",
      cardSpacing: 6,
      cardRadius: 4,
      imageScale: 1,
      showProductName: true,
      showMRP: true,
      showDiscount: true,
      productIds: sampleProducts.map((product) => product.id),
    },
    footer: {
      logoVisible: true,
      socialIconsVisible: true,
      qrVisible: false,
      backgroundColor: "#7c2d12",
      textColor: "#ffffff",
      accentColor: "#facc15",
      customTermsText: "Offers valid while stocks last.",
    },
  };
}
