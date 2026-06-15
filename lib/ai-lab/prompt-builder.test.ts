import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  AI_LAB_HERO_IMAGE_RULE,
  buildAILabPrompt,
  buildContextualImproveChips,
  buildHeroImagePrompt,
  defaultImageDirection,
  detectBasketCategoryRecipe,
  detectContextSignals,
} from "@/lib/ai-lab/prompt-builder"
import type { AILabInputs } from "@/lib/ai-lab/types"
import type { BasketWithItems } from "@/lib/baskets"
import type { StoreProfile } from "@/lib/store-profile"

const basket: BasketWithItems = {
  id: "basket-1",
  store_id: "store-1",
  name: "Weekend basket",
  created_at: "2026-06-13T00:00:00.000Z",
  preview_image_url: null,
  items: [
    {
      id: "item-1",
      basket_id: "basket-1",
      position: 0,
      product_name: "Aashirvaad Atta",
      price: 199,
      mrp: 249,
      unit: "5 kg",
      image_url: null,
      image_bank_id: null,
    },
    {
      id: "item-2",
      basket_id: "basket-1",
      position: 1,
      product_name: "Amul Butter",
      price: 52,
      mrp: 60,
      unit: "100 g",
      image_url: null,
      image_bank_id: null,
    },
  ],
}

const store: StoreProfile = {
  name: "City Fresh Mart",
  logo_url: "https://example.com/logo.png",
  whatsapp_number: "+91 9876543210",
  phone: "+91 9999999999",
  address: "MG Road",
  city: "Pune",
  primary_color: "#ED1648",
  accent_color: "#FFD700",
  default_paper_size: "A4",
  default_language: "en",
  price_code: "MRP",
  currency: "INR",
  currency_symbol: "Rs",
  country_code: "IN",
  disclaimer: "Offers valid while stocks last.",
}

const inputs: AILabInputs = {
  basket_id: "basket-1",
  language: "en",
  paper_size: "A4",
}

function basketWithProducts(name: string, productNames: string[]): BasketWithItems {
  return {
    ...basket,
    name,
    items: productNames.map((productName, index) => ({
      ...basket.items[index % basket.items.length],
      id: `recipe-item-${index + 1}`,
      position: index,
      product_name: productName,
    })),
  }
}

const heroRule = `Create exactly one standalone 16:9 landscape supermarket flyer hero image.

Resolution target: 3840×2160 or high-resolution 16:9.

Full-bleed edge-to-edge hero artwork. No side bands, no white margins, no blurred borders, no footer, no product grid, no store name, no phone number, no address, no prices.

Keep all important title text inside the center-safe area with enough top, bottom, left, and right margin so it will not crop when used as a flyer hero.

The image is only the designed hero/header area. Product grid and footer will be added separately by the app.`

describe("AI Lab prompt builder", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-10-20T09:00:00+05:30"))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("includes every basket product exactly in the product section", () => {
    const context = detectContextSignals(inputs, basket, store)
    const prompt = buildAILabPrompt(context, basket, store)

    expect(prompt).toContain("Aashirvaad Atta")
    expect(prompt).toContain("Amul Butter")
    expect(prompt).toContain("Sale Rs199")
    expect(prompt).toContain("MRP Rs249")
  })

  it("detects a structured beauty/personal-care recipe from selected basket products before a vague festival prompt", () => {
    const personalCareBasket = basketWithProducts("BEA basket", [
      "Lux Soap",
      "Dove Shampoo",
      "Nivea Cream",
      "Vaseline Body Lotion",
    ])

    const recipe = detectBasketCategoryRecipe({
      basket: personalCareBasket,
      promptHint: "gudi padwa offer",
    })

    expect(recipe).toMatchObject({
      dominantCategory: "beauty_personal_care",
      market: "India",
      heroStylePreset: "beauty_hygiene_premium_flash",
    })
    expect(recipe.supportingCategories).toContain("soap_shampoo_hygiene")
    expect(recipe.mustIncludeVisualCues.join(" ")).toContain("soaps")
    expect(recipe.mustIncludeVisualCues.join(" ")).toContain("shampoo")
    expect(recipe.mustAvoidCategories).toEqual(expect.arrayContaining(["snacks_biscuits", "fresh_produce", "oil_ghee"]))
  })

  it("detects snacks/biscuits from the basket even when the user asks for a beauty mood", () => {
    const snacksBasket = basketWithProducts("Snack basket", [
      "Parle-G Biscuit",
      "Good Day Cookies",
      "Masala Chips",
      "Aloo Bhujia Namkeen",
    ])

    const recipe = detectBasketCategoryRecipe({
      basket: snacksBasket,
      promptHint: "luxury premium beauty campaign with cinematic lighting",
    })

    expect(recipe.dominantCategory).toBe("snacks_biscuits")
    expect(recipe.heroStylePreset).toBe("flash_sale_grocery_energy")
    expect(recipe.supportingCategories).not.toContain("beauty_personal_care")
    expect(recipe.mustAvoidCategories).toEqual(expect.arrayContaining(["beauty_personal_care", "cleaning_home_care"]))
  })

  it("uses mixed hypermarket only for broad baskets and gates the motion preset away from personal care", () => {
    const mixedBasket = basketWithProducts("Monthly hypermarket basket", [
      "Aashirvaad Atta",
      "Amul Butter",
      "Parle-G Biscuit",
      "Surf Excel Detergent",
      "Tata Tea",
      "Coca Cola",
    ])
    const personalCareBasket = basketWithProducts("Personal care basket", [
      "Dove Soap",
      "Clinic Plus Shampoo",
      "Nivea Cream",
      "Vaseline Lotion",
    ])

    expect(detectBasketCategoryRecipe({ basket: mixedBasket }).dominantCategory).toBe("mixed_hypermarket")
    expect(detectBasketCategoryRecipe({ basket: mixedBasket, promptHint: "super savings trolley ride motion hero" }).heroStylePreset).toBe("super_savings_motion_hero")
    expect(detectBasketCategoryRecipe({ basket: personalCareBasket, promptHint: "super savings trolley ride motion hero" }).heroStylePreset).toBe("beauty_hygiene_premium_flash")
  })

  it.each([
    ["en", "Write ALL copy in English"],
    ["hi", "Write ALL copy in Hindi using Devanagari script"],
    ["mr", "Write ALL copy in Marathi using Devanagari script"],
  ])("contains the %s language instruction", (language, expected) => {
    const context = detectContextSignals({ ...inputs, language }, basket, store)

    expect(buildAILabPrompt(context, basket, store)).toContain(expected)
  })

  it("contains Diwali and weekend-sale occasion context", () => {
    const diwaliContext = detectContextSignals(inputs, basket, store)
    const diwaliPrompt = buildAILabPrompt(diwaliContext, basket, store)

    vi.setSystemTime(new Date("2026-06-12T09:00:00+05:30"))
    const weekendContext = detectContextSignals(inputs, basket, store)
    const weekendPrompt = buildAILabPrompt(weekendContext, basket, store)

    expect(diwaliContext.occasion).toBe("diwali")
    expect(diwaliPrompt).toContain("Diwali is India's biggest shopping festival")
    expect(weekendContext.occasion).toBe("weekend-sale")
    expect(weekendPrompt).toContain("Weekend shoppers")
  })

  it("contains store name when available", () => {
    const context = detectContextSignals(inputs, basket, store)

    expect(buildAILabPrompt(context, basket, store)).toContain("Store name: City Fresh Mart")
  })

  it("asks the text model for a Studio palette JSON object", () => {
    const context = detectContextSignals(inputs, basket, store)
    const prompt = buildAILabPrompt(context, basket, store)

    expect(prompt).toContain('"palette"')
    expect(prompt).toContain('"header_background_color": "#RRGGBB"')
    expect(prompt).toContain('"product_area_background_color": "#RRGGBB"')
    expect(prompt).toContain('"product_card_background_color": "#RRGGBB"')
    expect(prompt).toContain('"card_background_color": "#RRGGBB"')
    expect(prompt).toContain('"grid_bg": "#RRGGBB"')
    expect(prompt).toContain('"card_bg": "#RRGGBB"')
    expect(prompt).toContain('"grid_border_color": "#RRGGBB"')
    expect(prompt).toContain('"discount_badge_color": "#RRGGBB"')
    expect(prompt).toContain('"mrp_badge_color": "#RRGGBB"')
    expect(prompt).toContain('"date_badge_color": "#RRGGBB"')
    expect(prompt).toContain('"footer_background_color": "#RRGGBB"')
    expect(prompt).toContain('"footer_accent_color": "#RRGGBB"')
    expect(prompt).toContain("coordinated but not identical")
    expect(prompt).toContain("The app renders the product grid and footer separately")
  })

  it("lets a user prompt hint steer the occasion (and theme) over auto-detection", () => {
    // beforeEach pins the date inside the Diwali window, so auto-detect = diwali.
    expect(detectContextSignals(inputs, basket, store).occasion).toBe("diwali")

    // A typed hint overrides the date/basket auto-detection...
    expect(detectContextSignals(inputs, basket, store, "Weekend mega offer").occasion).toBe("weekend-sale")
    expect(detectContextSignals(inputs, basket, store, "Monsoon fresh deals").occasion).toBe("monsoon-fresh")

    // ...and a festive hint drives the festive-warm (gold/red) mood, not just the copy.
    const holi = detectContextSignals(inputs, basket, store, "Holi colours blast")
    expect(holi.occasion).toBe("holi")
    expect(holi.mood).toBe("festive-warm")
  })

  it("includes the fixed 16:9 hero-only rule in premium image prompts", () => {
    const context = detectContextSignals(inputs, basket, store, "weekend biscuit offer")
    const prompt = buildHeroImagePrompt(
      context,
      {
        offer_headline: "WEEKEND BISCUIT OFFER",
        primary_color: "#E53935",
        accent_color: "#FFD600",
      },
      "weekend biscuit offer"
    )

    expect(AI_LAB_HERO_IMAGE_RULE).toBe(heroRule)
    expect(prompt).toContain(heroRule)
    expect(prompt).toContain("User mood/theme hint: weekend biscuit offer")
    expect(prompt).toContain("Depict it only when it matches the selected basket products and category")
    expect(prompt).toContain("Priority order for hero content")
  })

  it("steers premium images to supermarket hero artwork and excludes full-flyer content", () => {
    const context = detectContextSignals(inputs, basket, store, "premium supermarket look")
    const prompt = buildHeroImagePrompt(
      context,
      {
        offer_headline: "WEEKEND BISCUIT OFFER",
        primary_color: "#E53935",
        accent_color: "#FFD600",
      },
      "premium supermarket look"
    )

    expect(prompt).toContain("show only Indian supermarket/kirana/grocery products that match the CATEGORY LOCK above")
    expect(prompt).toContain("Do not show fashion, clothing, electronics, appliances, jewellery")
    expect(prompt).toContain("Do not generate the full flyer")
    expect(prompt).toContain("no blank bottom strip")
    expect(prompt).toContain("multiple products from one or more grocery categories may be featured")
  })

  it("turns a short beauty prompt into an expert premium supermarket hero prompt", () => {
    const beautyBasket: BasketWithItems = {
      ...basket,
      name: "Beauty and hygiene basket",
      items: [
        { ...basket.items[0], product_name: "Lakme Face Cream", unit: "50 g" },
        { ...basket.items[1], product_name: "Dove Shampoo", unit: "180 ml" },
      ],
    }
    const context = detectContextSignals(inputs, beautyBasket, store, "beauty products for women")
    const direction = {
      heroStyle: "people-products" as const,
      vibe: "premium-clean" as const,
      textStyle: "bold-3d-retail-title" as const,
    }
    const prompt = buildHeroImagePrompt(
      context,
      {
        offer_headline: "BEAUTY DEALS",
        primary_color: "#BE185D",
        accent_color: "#F9E4A8",
      },
      "beauty products for women",
      beautyBasket,
      direction
    )

    expect(prompt).toContain("Premium supermarket beauty and hygiene promotional hero image")
    expect(prompt).toContain("women-focused shopping mood")
    expect(prompt).toContain("pink, gold, cream")
    expect(prompt).toContain("Lakme Face Cream")
    expect(prompt).toContain("Dove Shampoo")
    expect(prompt).toContain("People + products")
    expect(prompt).toContain("Premium clean")
    expect(prompt).toContain("Bold 3D retail title")
  })

  it("includes all three image direction choices in the internal hero prompt", () => {
    const context = detectContextSignals(inputs, basket, store, "biscuit weekend offer")
    const prompt = buildHeroImagePrompt(
      context,
      {
        offer_headline: "BISCUIT BLAST",
        primary_color: "#E53935",
        accent_color: "#FFD600",
      },
      "biscuit weekend offer",
      basket,
      {
        heroStyle: "products-only",
        vibe: "big-discount-energy",
        textStyle: "bold-3d-retail-title",
      }
    )

    expect(prompt).toContain("Hero style: Products only")
    expect(prompt).toContain("Vibe: Big discount energy")
    expect(prompt).toContain("Text style: Bold 3D retail title")
    expect(prompt).toContain("strong glossy dimensional retail typography")
  })

  it("allows English hero prompts to request bold 3D retail title text", () => {
    const context = detectContextSignals(inputs, basket, store, "weekend biscuit offer")
    const prompt = buildHeroImagePrompt(
      context,
      {
        offer_headline: "BISCUIT BLAST",
        primary_color: "#E53935",
        accent_color: "#FFD600",
      },
      "weekend biscuit offer",
      basket,
      {
        heroStyle: "products-only",
        vibe: "big-discount-energy",
        textStyle: "bold-3d-retail-title",
      }
    )

    expect(prompt).toContain('Render at most this exact English headline: "BISCUIT BLAST"')
    expect(prompt).toContain("crisp readable English only")
    expect(prompt).toContain("no random unreadable text")
  })

  it("keeps Marathi and Hindi image prompts text-free instead of asking for Devanagari text", () => {
    const marathiContext = detectContextSignals({ ...inputs, language: "mr" }, basket, store, "holi offer")
    const prompt = buildHeroImagePrompt(
      marathiContext,
      {
        offer_headline: "होळी ऑफर",
        primary_color: "#E53935",
        accent_color: "#FFD600",
      },
      "holi offer",
      basket,
      {
        heroStyle: "products-only",
        vibe: "festival-colorful",
        textStyle: "bold-3d-retail-title",
      }
    )

    expect(prompt).toContain("Do not render Marathi, Hindi, or any Devanagari title text inside the image")
    expect(prompt).toContain("text-free or minimal-text hero artwork")
    expect(prompt).toContain("The app will render localized Marathi/Hindi text later with real fonts")
    expect(prompt).not.toContain('Render at most this exact English headline: "होळी ऑफर"')
  })

  it("chooses smart image direction defaults from prompt, basket, and language", () => {
    expect(defaultImageDirection({ language: "en", promptHint: "beauty products for women", basketName: "Beauty basket" })).toEqual({
      heroStyle: "products-only",
      vibe: "premium-clean",
      textStyle: "bold-3d-retail-title",
    })

    expect(defaultImageDirection({ language: "mr", promptHint: "holi offer", basketName: "Festival basket" })).toEqual({
      heroStyle: "products-only",
      vibe: "festival-colorful",
      textStyle: "minimal-no-text",
    })

    expect(defaultImageDirection({
      language: "mr",
      promptHint: "holi offer",
      basketName: "Beauty basket",
      productNames: ["Lakme Face Cream", "Dove Shampoo"],
    })).toEqual({
      heroStyle: "products-only",
      vibe: "festival-colorful",
      textStyle: "minimal-no-text",
    })
  })

  it("includes strict third-party store and fake logo safety rules in image prompts", () => {
    const context = detectContextSignals(inputs, basket, store, "beautiful supermarket offer")
    const prompt = buildHeroImagePrompt(
      context,
      { offer_headline: "BIG OFFER", primary_color: "#0F766E", accent_color: "#F97316" },
      "beautiful supermarket offer",
      basket
    )

    expect(prompt).toContain("BRAND AND LOGO SAFETY")
    expect(prompt).toContain("D-Mart, Reliance, Big Bazaar, Vishal, More, Star Bazaar")
    expect(prompt).toContain("plain unbranded clothing/aprons")
    expect(prompt).toContain("No fake brand logos")
    expect(prompt).not.toContain("Think DMart")
    expect(prompt).not.toContain("BigBazaar style promotional banner")
  })

  it("uses selected basket products as the primary image context over a conflicting short prompt", () => {
    const beautyBasket: BasketWithItems = {
      ...basket,
      name: "Personal care basket",
      items: [
        { ...basket.items[0], product_name: "Dove Soap" },
        { ...basket.items[1], product_name: "Clinic Plus Shampoo" },
        { ...basket.items[0], id: "item-3", product_name: "Nivea Cream" },
      ],
    }
    const context = detectContextSignals(inputs, beautyBasket, store, "biscuit weekend offer")
    const prompt = buildHeroImagePrompt(
      context,
      { offer_headline: "BEAUTY DEALS", primary_color: "#BE185D", accent_color: "#F9E4A8" },
      "biscuit weekend offer",
      beautyBasket
    )

    expect(prompt).toContain("Primary basket theme: beauty/personal care")
    expect(prompt).toContain("Dove Soap")
    expect(prompt).toContain("Clinic Plus Shampoo")
    expect(prompt).toContain("Nivea Cream")
    expect(prompt).toContain("Do not introduce unrelated categories such as biscuits, noodles, vegetables, cooking oil, or floor cleaner")
    expect(prompt).not.toContain("snack-party supermarket hero")
  })

  it("builds a structured India-market Alphenta house-style prompt for a personal-care basket with a festival theme", () => {
    const personalCareBasket = basketWithProducts("BEA basket", [
      "Lux Soap",
      "Dove Soap",
      "Nivea Cream",
      "Vaseline Body Lotion",
      "Clinic Plus Shampoo",
    ])
    const context = detectContextSignals(inputs, personalCareBasket, store, "gudi padwa offer")
    const prompt = buildHeroImagePrompt(
      context,
      { offer_headline: "BEAUTY DEALS", primary_color: "#BE185D", accent_color: "#F9E4A8" },
      "gudi padwa offer",
      personalCareBasket,
      {
        heroStyle: "products-only",
        vibe: "festival-colorful",
        textStyle: "bold-3d-retail-title",
      }
    )

    expect(prompt).toContain("Prompt priority: 1. selected basket products")
    expect(prompt).toContain("Market: India")
    expect(prompt).toContain("Indian supermarket/kirana/hypermarket")
    expect(prompt).toContain("Alphenta Beauty & Hygiene Premium Flash house style")
    expect(prompt).toContain("generic unbranded Indian FMCG-style bottles, soaps, cream tubs, shampoo silhouettes")
    expect(prompt).toContain("User requested visual treatment: gudi padwa offer")
    expect(prompt).toContain("Use the user request as mood, season, palette, lighting, and creative direction only")
    expect(prompt).toContain("Do not render exact real branded product packaging or logos")
    expect(prompt).not.toContain("Super Savings Ride")
    expect(prompt).not.toContain("snack-party supermarket hero")
  })

  it("keeps a user-requested luxury cinematic style without replacing a snacks basket category", () => {
    const snacksBasket = basketWithProducts("Biscuits basket", [
      "Parle-G Biscuit",
      "Good Day Cookies",
      "Masala Chips",
    ])
    const context = detectContextSignals(inputs, snacksBasket, store, "luxury cinematic premium")
    const prompt = buildHeroImagePrompt(
      context,
      { offer_headline: "SNACK DEALS", primary_color: "#DC2626", accent_color: "#FACC15" },
      "luxury cinematic premium",
      snacksBasket
    )

    expect(prompt).toContain("Dominant basket category: snacks_biscuits")
    expect(prompt).toContain("User requested visual treatment: luxury cinematic premium")
    expect(prompt).toContain("Alphenta Flash Sale Grocery Energy house style")
    expect(prompt).not.toContain("premium beauty aisle")
    expect(prompt).not.toContain("skincare product silhouettes")
  })

  it("adds strict regeneration cleanup constraints as structured prompt flags", () => {
    const personalCareBasket = basketWithProducts("Personal care basket", [
      "Dove Soap",
      "Clinic Plus Shampoo",
      "Nivea Cream",
    ])
    const context = detectContextSignals(inputs, personalCareBasket, store, "festival offer")

    const basketStrictPrompt = buildHeroImagePrompt(
      context,
      { offer_headline: "BEAUTY DEALS", primary_color: "#BE185D", accent_color: "#F9E4A8" },
      "festival offer",
      personalCareBasket,
      undefined,
      "basket_strict"
    )
    const marketPrompt = buildHeroImagePrompt(
      context,
      { offer_headline: "BEAUTY DEALS", primary_color: "#BE185D", accent_color: "#F9E4A8" },
      "festival offer",
      personalCareBasket,
      undefined,
      "indian_market_style"
    )
    const referencePrompt = buildHeroImagePrompt(
      context,
      { offer_headline: "BEAUTY DEALS", primary_color: "#BE185D", accent_color: "#F9E4A8" },
      "festival offer",
      personalCareBasket,
      undefined,
      "reference_style"
    )

    expect(basketStrictPrompt).toContain("Only show visual cues from selected basket category and supporting categories. Do not introduce unrelated products.")
    expect(marketPrompt).toContain("Use Indian supermarket/kirana/hypermarket promotional visual style, not global/foreign supermarket style.")
    expect(referencePrompt).toContain("Follow the Alphenta house style preset selected for this basket category.")
  })

  it("uses even a single selected basket product over a conflicting short prompt", () => {
    const pantryBasket: BasketWithItems = {
      ...basket,
      name: "Monthly basket",
      items: [
        { ...basket.items[0], product_name: "Aashirvaad Atta 5kg" },
      ],
    }
    const context = detectContextSignals(inputs, pantryBasket, store, "beauty products for women")
    const prompt = buildHeroImagePrompt(
      context,
      { offer_headline: "ATTA DEAL", primary_color: "#166534", accent_color: "#FACC15" },
      "beauty products for women",
      pantryBasket
    )

    expect(prompt).toContain("Primary basket theme: pantry/staples")
    expect(prompt).toContain("Aashirvaad Atta 5kg")
    expect(prompt).toContain("Selected basket products are the primary source of truth")
    expect(prompt).not.toContain("Premium supermarket beauty and hygiene promotional hero image")
  })

  it("keeps snacks baskets snack-focused even if the prompt mentions beauty", () => {
    const snacksBasket: BasketWithItems = {
      ...basket,
      name: "Biscuits and namkeen basket",
      items: [
        { ...basket.items[0], product_name: "Parle-G Biscuit" },
        { ...basket.items[1], product_name: "Good Day Cookies" },
        { ...basket.items[0], id: "item-3", product_name: "Masala Chips" },
      ],
    }
    const context = detectContextSignals(inputs, snacksBasket, store, "beauty products for women")
    const prompt = buildHeroImagePrompt(
      context,
      { offer_headline: "SNACK DEALS", primary_color: "#DC2626", accent_color: "#FACC15" },
      "beauty products for women",
      snacksBasket
    )

    expect(prompt).toContain("Primary basket theme: snacks/biscuits")
    expect(prompt).toContain("snack shelves")
    expect(prompt).toContain("Do not introduce skincare, shampoo, detergent, vegetables, or cooking oil")
    expect(prompt).not.toContain("Premium supermarket beauty and hygiene promotional hero image")
  })

  it("includes the complete negative constraint block for safe hero generation", () => {
    const context = detectContextSignals(inputs, basket, store, "monsoon grocery")
    const prompt = buildHeroImagePrompt(
      context,
      { offer_headline: "MONSOON DEALS", primary_color: "#0F766E", accent_color: "#F97316" },
      "monsoon grocery",
      basket
    )

    for (const phrase of [
      "store logos",
      "supermarket chain names",
      "staff uniform logos",
      "phone numbers",
      "addresses",
      "prices",
      "QR codes",
      "footer",
      "product grid",
      "watermark",
      "side borders",
      "white margins",
      "blank bottom strip",
      "duplicated products",
      "random unrelated categories",
      "products outside the selected basket context",
      "misspelled labels",
      "fake brand logos",
      "cluttered full flyer layout",
      "unreadable small text",
      "bad Devanagari text",
    ]) {
      expect(prompt).toContain(phrase)
    }
  })

  it("does not teach the copy model to imitate third-party supermarket chains", () => {
    const context = detectContextSignals(inputs, basket, store)
    const prompt = buildAILabPrompt(context, basket, store)

    expect(prompt).not.toContain("DMart")
    expect(prompt).not.toContain("BigBazaar")
    expect(prompt).not.toContain("Reliance Fresh style")
    expect(prompt).toContain("generic Indian supermarket and kirana retail campaigns")
  })

  it("adds category-specific enrichment for Holi and snacks", () => {
    const snacksBasket = basketWithProducts("Biscuits and snacks", [
      "Parle-G Biscuit",
      "Good Day Cookies",
      "Masala Chips",
    ])
    const holi = buildHeroImagePrompt(
      detectContextSignals(inputs, basket, store, "holi offer"),
      { offer_headline: "HOLI OFFER", primary_color: "#E53935", accent_color: "#FFD600" },
      "holi offer",
      basket
    )
    const snacks = buildHeroImagePrompt(
      detectContextSignals(inputs, snacksBasket, store, "biscuit weekend offer"),
      { offer_headline: "BISCUIT BLAST", primary_color: "#E53935", accent_color: "#FFD600" },
      "biscuit weekend offer",
      snacksBasket
    )

    expect(holi).toContain("Holi grocery promotional hero")
    expect(holi).toContain("gulal-inspired color energy")
    expect(snacks).toContain("snack-party supermarket hero")
    expect(snacks).toContain("yellow, red, orange, chocolate brown")
  })

  it("builds contextual improve chips from category, direction, and language", () => {
    expect(
      buildContextualImproveChips({
        promptHint: "beauty products for women",
        basketName: "Beauty basket",
        productNames: ["Lakme Face Cream", "Dove Shampoo"],
        heroStyle: "people-products",
        vibe: "premium-clean",
        textStyle: "bold-3d-retail-title",
        language: "en",
        offerHeadline: "BEAUTY DEALS",
      })
    ).toEqual(expect.arrayContaining(["Make it more premium beauty-focused", "Use softer pink and gold palette", "Show more skincare products"]))

    expect(
      buildContextualImproveChips({
        promptHint: "holi offer",
        basketName: "Festival basket",
        productNames: ["Biscuit Pack", "Thandai Mix"],
        heroStyle: "products-only",
        vibe: "festival-colorful",
        textStyle: "minimal-no-text",
        language: "mr",
        offerHeadline: "होळी ऑफर",
      })
    ).toEqual(expect.arrayContaining(["Use warmer Holi colors", "Add festive gulal energy", "Keep image mostly text-free"]))
  })
})
