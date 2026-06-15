import { describe, expect, it } from "vitest"

import {
  buildPopularImageBank,
  normalizeImageBankQuery,
  searchImageBankItems,
  type SearchableImageBankItem,
} from "@/lib/image-bank-search"

const items: SearchableImageBankItem[] = [
  {
    id: "parle-g",
    display_name: "Parle-G Original Gluco Biscuits",
    canonical_name: "Parle G Biscuits",
    brand: "Parle-G",
    category: "biscuits-cookies",
    image_url: "/parle.png",
    aliases: ["biscuit", "gluco biscuit"],
    source: "system",
  },
  {
    id: "generic-biscuit",
    display_name: "Generic Biscuit Pack",
    canonical_name: "Biscuit",
    brand: null,
    category: "biscuits-cookies",
    image_url: "/generic-biscuit.png",
    aliases: ["cookies"],
    source: "system",
  },
  {
    id: "tata-tea",
    display_name: "Tata Tea Premium",
    canonical_name: "Tata Tea",
    brand: "Tata Tea",
    category: "tea-coffee",
    image_url: "/tata-tea.png",
    aliases: ["chai", "chai patti"],
    source: "system",
  },
  {
    id: "generic-tea",
    display_name: "Loose Tea Powder",
    canonical_name: "Tea Powder",
    brand: null,
    category: "tea-coffee",
    image_url: "/generic-tea.png",
    aliases: ["chai patti"],
    source: "system",
  },
  {
    id: "saffola",
    display_name: "Saffola Gold Cooking Oil",
    canonical_name: "Saffola Oil",
    brand: "Saffola",
    category: "oil-ghee",
    image_url: "/saffola.png",
    aliases: ["edible oil", "tel"],
    source: "system",
  },
  {
    id: "generic-oil",
    display_name: "Generic Oil Bottle",
    canonical_name: "Cooking Oil",
    brand: null,
    category: "oil-ghee",
    image_url: "/generic-oil.png",
    aliases: ["tel"],
    source: "system",
  },
  {
    id: "surf",
    display_name: "Surf Excel Detergent Powder",
    canonical_name: "Surf Excel",
    brand: "Surf Excel",
    category: "cleaning",
    image_url: "/surf.png",
    aliases: ["washing powder", "detergent"],
    source: "system",
  },
  {
    id: "dabur-honey",
    display_name: "Dabur Honey",
    canonical_name: "Dabur Honey",
    brand: "Dabur",
    category: "honey-health",
    image_url: "/dabur.png",
    aliases: ["honey jar"],
    source: "system",
  },
  {
    id: "generic-honey",
    display_name: "Generic Honey Jar",
    canonical_name: "Honey",
    brand: null,
    category: "honey-health",
    image_url: "/generic-honey.png",
    aliases: ["honey jar"],
    source: "system",
  },
  {
    id: "head-shoulders",
    display_name: "Head & Shoulders Shampoo",
    canonical_name: "Head And Shoulders",
    brand: "Head & Shoulders",
    category: "personal-care",
    image_url: "/hs.png",
    aliases: ["head shoulders", "hair care"],
    source: "system",
  },
  {
    id: "generic-shampoo",
    display_name: "Generic Shampoo Bottle",
    canonical_name: "Shampoo",
    brand: null,
    category: "personal-care",
    image_url: "/generic-shampoo.png",
    aliases: ["hair care"],
    source: "system",
  },
  {
    id: "catch-masala",
    display_name: "Catch Garam Masala",
    canonical_name: "Catch Masala",
    brand: "Catch",
    category: "masala-spices",
    image_url: "/catch.png",
    aliases: ["spices", "garam masala"],
    source: "system",
  },
  {
    id: "loose-masala",
    display_name: "Loose Spice Bowl",
    canonical_name: "Masala",
    brand: null,
    category: "masala-spices",
    image_url: "/loose-masala.png",
    aliases: ["spice"],
    source: "system",
  },
  {
    id: "aashirvaad",
    display_name: "Aashirvaad Chakki Atta",
    canonical_name: "Aashirvaad Atta",
    brand: "Aashirvaad",
    category: "atta-flour",
    image_url: "/aashirvaad.png",
    aliases: ["aata", "chakki atta"],
    source: "system",
  },
  {
    id: "generic-atta",
    display_name: "Generic Wheat Flour",
    canonical_name: "Atta",
    brand: null,
    category: "atta-flour",
    image_url: "/generic-atta.png",
    aliases: ["flour", "aata"],
    source: "system",
  },
  {
    id: "haldiram",
    display_name: "Haldiram Bhujia Namkeen",
    canonical_name: "Haldiram Bhujia",
    brand: "Haldiram",
    category: "snacks",
    image_url: "/haldiram.png",
    aliases: ["namkeen", "bhujia", "sev"],
    source: "system",
  },
  {
    id: "tomato",
    display_name: "Fresh Tomato",
    canonical_name: "Tomato",
    brand: null,
    category: "vegetables",
    image_url: "/tomato.png",
    aliases: ["tamatar", "tomatoes"],
    source: "system",
  },
]

function idsFor(query: string) {
  return searchImageBankItems(items, { query }).map((item) => item.id)
}

describe("image bank FMCG search", () => {
  it("keeps useful pack sizes while stripping noisy pack words", () => {
    expect(normalizeImageBankQuery("Parle-G biscuit packet 500g")).toBe("parle g biscuit 500g")
  })

  it("returns branded biscuits before generic biscuit images", () => {
    const ids = idsFor("biscuits")
    expect(ids[0]).toBe("parle-g")
    expect(ids.indexOf("parle-g")).toBeLessThan(ids.indexOf("generic-biscuit"))
  })

  it.each([
    ["tea", "tata-tea", "generic-tea"],
    ["oil", "saffola", "generic-oil"],
    ["honey", "dabur-honey", "generic-honey"],
    ["shampoo", "head-shoulders", "generic-shampoo"],
    ["masala", "catch-masala", "loose-masala"],
    ["atta", "aashirvaad", "generic-atta"],
  ])("prioritizes branded packaged FMCG for %s", (query, branded, generic) => {
    const ids = idsFor(query)
    expect(ids[0]).toBe(branded)
    expect(ids.indexOf(branded)).toBeLessThan(ids.indexOf(generic))
  })

  it("matches Hinglish and alias terms", () => {
    expect(idsFor("aata")[0]).toBe("aashirvaad")
    expect(idsFor("bhujia")[0]).toBe("haldiram")
    expect(idsFor("surf")[0]).toBe("surf")
  })

  it("does not penalize naturally unbranded fresh produce", () => {
    expect(idsFor("tomato")[0]).toBe("tomato")
  })

  it("builds the popular tab with branded FMCG before generic assets", () => {
    const popular = buildPopularImageBank(items)
    expect(popular[0]?.items[0]?.id).not.toBe("generic-biscuit")
    expect(popular.flatMap((group) => group.items).findIndex((item) => item.id === "parle-g")).toBeLessThan(
      popular.flatMap((group) => group.items).findIndex((item) => item.id === "generic-biscuit")
    )
  })
})
