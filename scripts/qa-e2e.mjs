import { chromium } from "@playwright/test"
import { mkdirSync, statSync } from "node:fs"

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3010"
const SLUG = "weekend-big-deals"
mkdirSync(".tmp/qa", { recursive: true })

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 1, acceptDownloads: true })
const page = await ctx.newPage()
const consoleErrors = []
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()) })
page.on("pageerror", (e) => consoleErrors.push("PAGEERROR: " + e.message))

const results = []
const ok = (name, cond, extra = "") => {
  const line = `${cond ? "PASS" : "FAIL"}  ${name}${extra ? " — " + extra : ""}`
  results.push(line); console.log(line)
}
const shot = (n) => page.screenshot({ path: `.tmp/qa/${n}.png` }).catch(() => {})

async function openTool(name) {
  await page.getByTestId(`tool-${name}`).filter({ visible: true }).first().click()
  await page.getByTestId(`panel-${name}`).filter({ visible: true }).first().waitFor({ state: "visible", timeout: 10000 })
  await page.waitForTimeout(300)
}
const cardCount = () => page.locator("[data-product-card]").count()
const mixedInfo = () => page.evaluate(() => {
  const g = document.querySelector('[data-testid="mixed-grid"]')
  return g ? { type: g.getAttribute("data-layout-type"), n: g.children.length } : null
})

// ---------- S1: TEMPLATE OPEN ----------
await page.goto(`${BASE}/studio/${SLUG}`, { waitUntil: "domcontentloaded" })
await page.locator("#flyer-canvas").first().waitFor({ state: "visible", timeout: 30000 })
await page.locator('[data-testid="zone-grid"]').first().waitFor({ state: "visible", timeout: 30000 })
await page.waitForTimeout(1000)
ok("S1 template opens (canvas+grid)", (await cardCount()) > 0, `${await cardCount()} cards`)
await shot("01-template")

// ---------- S3: PRICE EDIT via Edit Product modal ----------
await openTool("grid")
await page.mouse.move(10, 10); await page.waitForTimeout(200)
const card0 = page.locator('[data-testid="product-card-0"]').first()
await card0.hover({ force: true }); await page.waitForTimeout(400)
await page.locator('[data-testid="product-edit-overlay-button-0"]').first().click({ force: true })
const dialog = page.locator('[data-testid="edit-product-dialog"]').first()
await dialog.waitFor({ state: "visible", timeout: 8000 })
await page.getByLabel("Sale Price").first().fill("999")
await page.waitForTimeout(200)
await shot("02-price-modal")
await page.getByRole("button", { name: "Save Changes" }).first().click()
await page.waitForTimeout(700)
const price0 = await page.locator('[data-testid="product-card-0"] [data-testid="price"]').first().textContent().catch(() => null)
ok("S3 price edit applies to card", (price0 || "").includes("999"), `card price="${price0}"`)
await shot("03-after-price")

// ---------- S4: IMAGE SCALE + CARD BACKGROUND COLOR ----------
await openTool("grid")
const bgInput = page.locator('label:has-text("Card background color") input.font-mono').first()
await bgInput.scrollIntoViewIfNeeded()
await bgInput.fill("#FFE08A")
await page.waitForTimeout(500)
const cardBg = await page.evaluate(() => {
  const a = document.querySelector("[data-product-card]"); return a ? getComputedStyle(a).backgroundColor : null
})
ok("S4 card background color change", cardBg === "rgb(255, 224, 138)", `bg=${cardBg}`)

const imgVal0 = await page.locator('[data-testid="slider-product-image-scale-value"]').first().textContent().catch(() => null)
await page.locator('[data-testid="slider-product-image-scale"] [data-slot="slider-thumb"]').first().click()
for (let i = 0; i < 4; i++) { await page.keyboard.press("ArrowRight"); await page.waitForTimeout(60) }
const imgVal1 = await page.locator('[data-testid="slider-product-image-scale-value"]').first().textContent().catch(() => null)
ok("S4 image scale slider changes value", imgVal0 !== imgVal1, `${imgVal0} -> ${imgVal1}`)
await shot("04-image-cardbg")

// ---------- S4b: grid sliders interactive ----------
for (const t of ["slider-card-spacing", "slider-card-radius", "slider-card-height-scale"]) {
  const v0 = await page.locator(`[data-testid="${t}-value"]`).first().textContent().catch(() => null)
  await page.locator(`[data-testid="${t}"] [data-slot="slider-thumb"]`).first().click()
  await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight"); await page.waitForTimeout(120)
  const v1 = await page.locator(`[data-testid="${t}-value"]`).first().textContent().catch(() => null)
  ok(`S4b ${t} interactive`, v0 !== v1, `${v0} -> ${v1}`)
}

// ---------- S5: ALL GRID STYLES ----------
await page.getByTestId("grid-style-uniform_4x3").first().click(); await page.waitForTimeout(500)
const cols4 = await page.evaluate(() => {
  const g = document.querySelector('[data-testid="zone-grid"] .grid'); return g ? getComputedStyle(g).gridTemplateColumns.split(" ").length : 0
})
ok("S5 uniform_4x3 -> 4 columns", cols4 === 4, `cols=${cols4}`)
await page.getByTestId("grid-style-mosaic_spice").first().click(); await page.waitForTimeout(500)
const m = await mixedInfo()
ok("S5 mosaic_spice grid", !!m && m.type === "mosaic_spice" && m.n === 10, JSON.stringify(m))
await shot("05-mosaic")
await page.getByTestId("grid-style-hero_mixed").first().click(); await page.waitForTimeout(500)
const hh = await mixedInfo()
ok("S5 hero_mixed grid", !!hh && hh.type === "hero_mixed" && hh.n === 9, JSON.stringify(hh))
await shot("06-hero")
await page.getByTestId("grid-style-mosaic_spice").first().click(); await page.waitForTimeout(400)

// ---------- S6: SAVE ----------
await page.getByRole("button", { name: "Save", exact: true }).first().click()
await page.waitForTimeout(900)
const saved = await page.evaluate((slug) => {
  const raw = localStorage.getItem(`shelfsnap_flyer_zones_v1:${slug}`)
  if (!raw) return null
  const z = JSON.parse(raw)
  return { gridLayoutType: z.productGrid?.gridLayoutType, bg: z.productGrid?.globalCardBackground }
}, SLUG)
ok("S6 save writes localStorage zones", !!saved, JSON.stringify(saved))
ok("S6 saved gridLayoutType = mosaic", saved?.gridLayoutType === "mosaic_spice", saved?.gridLayoutType)
ok("S6 saved card bg persisted", (saved?.bg || "").toUpperCase() === "#FFE08A", saved?.bg)

// ---------- S7: REOPEN ----------
await page.goto(`${BASE}/studio/${SLUG}`, { waitUntil: "domcontentloaded" })
await page.locator("#flyer-canvas").first().waitFor({ state: "visible", timeout: 30000 })
await page.waitForTimeout(1600)
const reM = await mixedInfo()
const reBg = await page.evaluate(() => { const a = document.querySelector("[data-product-card]"); return a ? getComputedStyle(a).backgroundColor : null })
ok("S7 reopen restores mosaic grid", !!reM && reM.type === "mosaic_spice", JSON.stringify(reM))
ok("S7 reopen restores card bg", reBg === "rgb(255, 224, 138)", `bg=${reBg}`)
const reopenPrices = await page.locator('[data-product-card] [data-testid="price"]').allTextContents()
ok("S7 reopen restores edited price", reopenPrices.some((t) => t.includes("999")), "price 999 present")
await shot("07-reopen")

// ---------- S8: EXPORT PNG + PDF ----------
await openTool("export")
const dlPng = page.waitForEvent("download", { timeout: 30000 })
await page.getByTestId("export-whatsapp-png").first().click()
const png = await dlPng
const pngPath = ".tmp/qa/export.png"; await png.saveAs(pngPath)
ok("S8 export PNG downloads", statSync(pngPath).size > 1000, `${statSync(pngPath).size} bytes, name=${png.suggestedFilename()}`)

const dlPdf = page.waitForEvent("download", { timeout: 30000 })
await page.getByTestId("export-print-pdf").first().click()
const pdf = await dlPdf
const pdfPath = ".tmp/qa/export.pdf"; await pdf.saveAs(pdfPath)
ok("S8 export PDF downloads", statSync(pdfPath).size > 1000, `${statSync(pdfPath).size} bytes, name=${pdf.suggestedFilename()}`)
await shot("08-export")

// ---------- console errors (filter benign image/network 404s) ----------
const meaningful = consoleErrors.filter((e) => !/Failed to load resource|pollinations|favicon|404|net::ERR/i.test(e))
console.log("\n===== RESULTS =====")
results.forEach((r) => console.log(r))
console.log(`\nconsole errors (meaningful): ${meaningful.length}`)
meaningful.slice(0, 12).forEach((e) => console.log("  ! " + e.slice(0, 180)))
console.log(`console errors (total incl benign): ${consoleErrors.length}`)
await browser.close()
console.log("done")
