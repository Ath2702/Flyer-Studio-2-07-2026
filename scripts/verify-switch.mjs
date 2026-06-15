import { chromium } from "@playwright/test"
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3010"
const browser = await chromium.launch()
const page = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }).then(c => c.newPage())
await page.goto(`${BASE}/studio/weekend-big-deals`, { waitUntil: "domcontentloaded" })
await page.locator('#flyer-canvas').first().waitFor({ state: "visible", timeout: 30000 })
await page.locator('[data-testid="zone-grid"]').first().waitFor({ state: "visible", timeout: 30000 })

const countCards = () => page.locator('[data-product-card]').count()
const uniformCount = await countCards()
console.log("uniform cards:", uniformCount)

// Open Grid tool panel
await page.getByTestId("tool-grid").filter({ visible: true }).first().click()
await page.getByTestId("panel-grid").filter({ visible: true }).first().waitFor({ state: "visible", timeout: 10000 })

// Switch to Mosaic
await page.getByTestId("grid-style-mosaic_spice").first().click()
await page.waitForTimeout(800)
const mosaicChildren = await page.evaluate(() => document.querySelector('[data-testid="mixed-grid"]')?.children.length ?? -1)
const hint = await page.getByTestId("grid-style-hint").first().textContent()
console.log("mosaic children:", mosaicChildren, "| hint:", JSON.stringify(hint?.trim()))
await page.getByTestId("panel-grid").filter({ visible: true }).first().screenshot({ path: ".tmp/09-grid-style-selector.png" }).catch(()=>{})

// Switch to Hero
await page.getByTestId("grid-style-hero_mixed").first().click()
await page.waitForTimeout(600)
const heroChildren = await page.evaluate(() => document.querySelector('[data-testid="mixed-grid"]')?.children.length ?? -1)

// Switch back to Uniform -> products restored
await page.getByTestId("grid-style-uniform_5x3").first().click()
await page.waitForTimeout(800)
const restored = await countCards()
const mixedGone = await page.evaluate(() => !document.querySelector('[data-testid="mixed-grid"]'))
console.log("hero children:", heroChildren)
console.log("restored cards:", restored, "| mixed-grid removed:", mixedGone)
await browser.close()
