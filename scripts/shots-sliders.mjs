import { chromium } from "@playwright/test"
import { mkdirSync } from "node:fs"
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3010"
mkdirSync(".tmp", { recursive: true })
const browser = await chromium.launch()
const page = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 }).then(c => c.newPage())
await page.goto(`${BASE}/studio/weekend-big-deals`, { waitUntil: "domcontentloaded" })
await page.locator('#flyer-canvas').first().waitFor({ state: "visible", timeout: 30000 })
await page.locator('[data-testid="zone-grid"]').first().waitFor({ state: "visible", timeout: 30000 })

async function inspectSliders(where) {
  return page.evaluate((w) => {
    const out = []
    for (const root of document.querySelectorAll('[data-slot="slider"]')) {
      const track = root.querySelector('[data-slot="slider-track"]')
      const range = root.querySelector('[data-slot="slider-range"]')
      if (!track) continue
      const tb = track.getBoundingClientRect(), rb = range?.getBoundingClientRect()
      const ts = getComputedStyle(track), rs = range ? getComputedStyle(range) : null
      out.push({
        trackH: Math.round(tb.height), trackBg: ts.backgroundColor,
        rangeW: rb ? Math.round(rb.width) : null, rangeH: rb ? Math.round(rb.height) : null,
        rangeBg: rs ? rs.backgroundColor : null,
      })
    }
    return { where: w, count: out.length, sliders: out }
  }, where)
}

// GRID panel (has Price settings sliders + grid sliders + Quick controls)
await page.getByTestId("tool-grid").filter({ visible: true }).first().click()
const gp = page.getByTestId("panel-grid").filter({ visible: true }).first()
await gp.waitFor({ state: "visible", timeout: 10000 })
await page.waitForTimeout(500)
console.log(JSON.stringify(await inspectSliders("grid"), null, 0))
await gp.screenshot({ path: ".tmp/10-grid-panel.png" })

// Quick controls card alone
const qc = page.getByText("Quick controls", { exact: false }).first().locator("xpath=ancestor::*[contains(@class,'rounded-lg')][1]")
await qc.screenshot({ path: ".tmp/13-quick-controls.png" }).catch(e => console.log("qc shot fail", e.message))

// PRODUCTS panel
await page.getByTestId("tool-products").filter({ visible: true }).first().click()
const pp = page.getByTestId("panel-products").filter({ visible: true }).first()
await pp.waitFor({ state: "visible", timeout: 10000 })
await page.waitForTimeout(500)
console.log(JSON.stringify(await inspectSliders("products"), null, 0))
await pp.screenshot({ path: ".tmp/11-products-panel.png" })

// EDIT PRODUCT modal
await page.getByTestId("tool-grid").filter({ visible: true }).first().click()
await page.waitForTimeout(300)
const card0 = page.locator('[data-testid="product-card-0"]').first()
await card0.hover()
await page.waitForTimeout(400)
await page.locator('[data-testid="product-edit-overlay-button-0"]').first().click()
await page.waitForTimeout(900)
console.log(JSON.stringify(await inspectSliders("edit-modal"), null, 0))
const dialog = page.locator('[role="dialog"]').first()
await dialog.screenshot({ path: ".tmp/12-edit-modal.png" }).catch(e => console.log("modal shot fail", e.message))

await browser.close()
console.log("done")
