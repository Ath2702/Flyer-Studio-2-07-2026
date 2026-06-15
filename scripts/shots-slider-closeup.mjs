import { chromium } from "@playwright/test"
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3010"
const browser = await chromium.launch()
const page = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 }).then(c => c.newPage())
await page.goto(`${BASE}/studio/weekend-big-deals`, { waitUntil: "domcontentloaded" })
await page.locator('#flyer-canvas').first().waitFor({ state: "visible", timeout: 30000 })

// --- Grid panel: closeup of several sliders ---
await page.getByTestId("tool-grid").filter({ visible: true }).first().click()
await page.getByTestId("panel-grid").filter({ visible: true }).first().waitFor({ state: "visible", timeout: 10000 })
const spacing = page.locator('label:has([data-testid="slider-card-spacing"])').first()
await spacing.scrollIntoViewIfNeeded()
await page.waitForTimeout(300)
// capture a cluster: card spacing, radius, product card size, image scale
const cluster = page.locator('label:has([data-testid="slider-card-spacing"])').first()
  .locator('xpath=ancestor::*[contains(@class,"rounded-lg")][1]')
await cluster.screenshot({ path: ".tmp/14-grid-sliders-closeup.png" })

// price badge size sliders cluster
const priceSlider = page.locator('label:has([data-testid="slider-price-badge-size"])').first()
await priceSlider.scrollIntoViewIfNeeded()
await page.waitForTimeout(300)
const priceCluster = priceSlider.locator('xpath=ancestor::*[contains(@class,"rounded-lg")][1]')
await priceCluster.screenshot({ path: ".tmp/15-price-sliders-closeup.png" }).catch(()=>page.screenshot({path:".tmp/15-price-sliders-closeup.png"}))

// --- Edit Product modal ---
await page.mouse.move(10, 10)
await page.waitForTimeout(200)
const card0 = page.locator('[data-testid="product-card-0"]').first()
await card0.scrollIntoViewIfNeeded()
await card0.hover({ force: true })
await page.waitForTimeout(400)
await page.locator('[data-testid="product-edit-overlay-button-0"]').first().click({ force: true })
await page.waitForTimeout(1000)
const dialog = page.locator('[role="dialog"]').first()
await dialog.waitFor({ state: "visible", timeout: 8000 })
// scroll to a slider inside the modal
const modalSlider = page.locator('[role="dialog"] [data-slot="slider"]').first()
await modalSlider.scrollIntoViewIfNeeded().catch(()=>{})
await page.waitForTimeout(300)
const dims = await page.evaluate(() => {
  const root = document.querySelector('[role="dialog"] [data-slot="slider"]')
  if (!root) return null
  const t = root.querySelector('[data-slot="slider-track"]').getBoundingClientRect()
  const r = root.querySelector('[data-slot="slider-range"]').getBoundingClientRect()
  return { trackH: Math.round(t.height), rangeW: Math.round(r.width), rangeH: Math.round(r.height) }
})
console.log("modal slider dims:", JSON.stringify(dims), "modal sliders:", await page.locator('[role="dialog"] [data-slot="slider"]').count())
await dialog.screenshot({ path: ".tmp/12-edit-modal.png" })
await browser.close()
console.log("done")
