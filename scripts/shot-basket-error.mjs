import { chromium } from "@playwright/test"
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3010"
const browser = await chromium.launch()
const page = await browser.newContext({ viewport: { width: 900, height: 820 }, deviceScaleFactor: 2 }).then(c => c.newPage())
await page.goto(`${BASE}/baskets/new`, { waitUntil: "networkidle" })
await page.locator('[data-testid="basket-name-section"]').first().waitFor({ state: "visible", timeout: 20000 })
// Force hydration sync: focus + type + clear so React owns the input state.
await page.locator('#basket-name').click()
await page.locator('#basket-name').fill("temp")
await page.locator('#basket-name').fill("")
await page.waitForTimeout(400)
await page.getByRole("button", { name: /Save Basket/i }).first().click()
await page.waitForTimeout(1200)
const diag = await page.evaluate(() => ({
  err: document.querySelector('[data-testid="basket-name-error"]')?.textContent?.trim() ?? null,
  ariaInvalid: document.querySelector('#basket-name')?.getAttribute("aria-invalid"),
}))
console.log("diag:", JSON.stringify(diag))
await page.locator('[data-testid="basket-name-section"]').first().screenshot({ path: ".tmp/08-basket-error.png" })
await browser.close()
