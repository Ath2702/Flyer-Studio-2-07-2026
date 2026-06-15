import { chromium } from "@playwright/test"
import { mkdirSync } from "node:fs"

const BASE = process.env.BASE_URL ?? "http://localhost:3000"
const OUT = ".tmp"
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
const page = await ctx.newPage()

async function shot(name, fn) {
  try {
    await fn()
    console.log(`OK   ${name}`)
  } catch (err) {
    console.log(`FAIL ${name}: ${err.message}`)
  }
}

async function gotoStudio(slug) {
  await page.goto(`${BASE}/studio/${slug}`, { waitUntil: "domcontentloaded" })
  await page.locator("#flyer-canvas").first().waitFor({ state: "visible", timeout: 30000 })
  await page.locator('[data-testid="zone-grid"]').first().waitFor({ state: "visible", timeout: 30000 })
  await page.waitForTimeout(1200)
}

async function grid() {
  return page.locator('[data-testid="zone-grid"]').first()
}

// 1. Normal uniform card grid (no hover)
await shot("01-normal-grid", async () => {
  await gotoStudio("weekend-big-deals")
  await (await grid()).screenshot({ path: `${OUT}/01-normal-grid.png` })
})

// 2. Hover card -> edit overlay above price/MRP/badge
await shot("02-hover-overlay", async () => {
  const card = page.locator('[data-testid="product-card-0"]').first()
  await card.hover()
  await page.waitForTimeout(500)
  await (await grid()).screenshot({ path: `${OUT}/02-hover-overlay.png` })
  // prove overlay (z-40) sits above price (z-30)
  const z = await page.evaluate(() => {
    const ov = document.querySelector('[data-testid^="product-edit-overlay-"]')
    const price = document.querySelector('[data-testid="price-strip"]')
    return { overlay: ov ? getComputedStyle(ov).zIndex : null, price: price ? getComputedStyle(price.closest("[class*=z-30]") ?? price).zIndex : null }
  })
  console.log("   zindex", JSON.stringify(z))
})

// 3. Missing MRP placeholder (editor) + compact MRP — full editor view
await shot("03-card-detail", async () => {
  await page.mouse.move(0, 0)
  await page.waitForTimeout(300)
  const probe = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('[data-product-card]')]
    const mrp = [...document.querySelectorAll('span')].find((s) => /MRP/.test(s.textContent || ""))
    const placeholder = document.querySelector('[data-editor-only="true"]')
    return { cards: cards.length, sampleMrp: mrp?.textContent?.replace(/\s+/g, " ").trim() ?? null, hasEditorOnly: Boolean(placeholder) }
  })
  console.log("   probe", JSON.stringify(probe))
  await page.screenshot({ path: `${OUT}/03-editor-full.png` })
})

// 4. Mosaic Spice Grid
await shot("04-mosaic", async () => {
  await gotoStudio("mosaic-spice-grid")
  await page.locator('[data-testid="mixed-grid"]').first().waitFor({ state: "visible", timeout: 30000 })
  const meta = await page.evaluate(() => {
    const g = document.querySelector('[data-testid="mixed-grid"]')
    return { type: g?.getAttribute("data-layout-type"), children: g?.children.length }
  })
  console.log("   mosaic", JSON.stringify(meta))
  await (await grid()).screenshot({ path: `${OUT}/04-mosaic.png` })
})

// 5. Hero Mixed Grid
await shot("05-hero-mixed", async () => {
  await gotoStudio("hero-mixed-grid")
  await page.locator('[data-testid="mixed-grid"]').first().waitFor({ state: "visible", timeout: 30000 })
  const meta = await page.evaluate(() => {
    const g = document.querySelector('[data-testid="mixed-grid"]')
    return { type: g?.getAttribute("data-layout-type"), children: g?.children.length }
  })
  console.log("   hero", JSON.stringify(meta))
  await (await grid()).screenshot({ path: `${OUT}/05-hero-mixed.png` })
})

// 6. Export mode — placeholders + editor chrome hidden, mixed grid still renders
await shot("06-export-mosaic", async () => {
  await gotoStudio("mosaic-spice-grid")
  await page.locator('[data-testid="mixed-grid"]').first().waitFor({ state: "visible", timeout: 30000 })
  const before = await page.evaluate(() => document.querySelectorAll('[data-editor-only="true"]').length)
  await page.evaluate(() => document.body.classList.add("export-rendering"))
  await page.waitForTimeout(300)
  const visibleEditorOnly = await page.evaluate(() =>
    [...document.querySelectorAll('[data-editor-only="true"]')].filter((e) => getComputedStyle(e).display !== "none").length
  )
  console.log("   export editor-only total/visible:", before, "/", visibleEditorOnly)
  await (await grid()).screenshot({ path: `${OUT}/06-export-mosaic.png` })
  await page.evaluate(() => document.body.classList.remove("export-rendering"))
})

// 7. Basket name section
await shot("07-basket-name", async () => {
  await page.goto(`${BASE}/baskets/new`, { waitUntil: "domcontentloaded" })
  const section = page.locator('[data-testid="basket-name-section"]').first()
  await section.waitFor({ state: "visible", timeout: 30000 })
  await section.screenshot({ path: `${OUT}/07-basket-name.png` })
})

// 8. Basket empty-save error
await shot("08-basket-error", async () => {
  await page.getByTestId("basket-add-products").first().waitFor({ state: "visible", timeout: 10000 }).catch(() => {})
  const saveBtn = page.getByRole("button", { name: /Save Basket/i }).first()
  await saveBtn.click()
  await page.locator('[data-testid="basket-name-error"]').first().waitFor({ state: "visible", timeout: 8000 })
  await page.locator('[data-testid="basket-name-section"]').first().screenshot({ path: `${OUT}/08-basket-error.png` })
})

await browser.close()
console.log("done")
