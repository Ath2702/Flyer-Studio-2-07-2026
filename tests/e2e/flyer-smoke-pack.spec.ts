import { execSync } from "node:child_process"
import { copyFile, mkdir, rm, writeFile } from "node:fs/promises"
import path from "node:path"

import type { ConsoleMessage, Page, Request, Response } from "@playwright/test"
import type { SupabaseClient } from "@supabase/supabase-js"

import { expect, test } from "../helpers/e2e-fixtures"

const ARTIFACT_ROOT = path.join(process.cwd(), "artifacts", "e2e-flyer-smoke-pack")
const GENERATED_FLYERS_DIR = path.join(ARTIFACT_ROOT, "generated-flyers")
const DOWNLOADS_DIR = path.join(ARTIFACT_ROOT, "downloads")
const SCREENSHOTS_DIR = path.join(ARTIFACT_ROOT, "screenshots")
const RUN_FLYER_SMOKE_PACK = process.env.RUN_FLYER_SMOKE_PACK === "1"

type SmokeProduct = {
  id: string
  requested: string
  displayName: string
  category: string
  brand: string
  price: number
  mrp: number
  color: string
}

type SmokeScenario = {
  number: number
  name: string
  basketName: string
  flyerName: string
  fileSlug: string
  template: {
    slug: string
    name: string
    category: string
  }
  products: SmokeProduct[]
}

type ScenarioReport = {
  name: string
  basket_id: string
  flyer_id: string
  template: string
  products_requested: string[]
  products_added: string[]
  timings_ms: {
    create_basket: number
    open_studio: number
    save_flyer: number
    export_png: number
    export_pdf: number
  }
  console_errors: string[]
  network_failures: string[]
  exported_files: string[]
  generated_flyer_files: string[]
  screenshots: string[]
  status: "passed" | "failed"
  error?: string
}

type SmokeReport = {
  started_at: string
  finished_at: string
  branch: string
  commit: string
  summary: {
    total_scenarios: 5
    passed: number
    failed: number
  }
  generated_flyers_folder: string
  scenarios: ScenarioReport[]
}

const PRODUCT_CATALOG: Record<string, SmokeProduct> = {
  tea: product(1, "tea", "E2E Smoke Tata Tea 250g", "tea-coffee", "Tata Tea", 115, 140, "#8b4513"),
  sugar: product(2, "sugar", "E2E Smoke Madhur Sugar 1kg", "daily-staples", "Madhur", 48, 60, "#f8fafc"),
  atta: product(3, "atta", "E2E Smoke Chakki Atta 5kg", "atta-flour", "Aashirvaad", 249, 310, "#f59e0b"),
  oil: product(4, "oil", "E2E Smoke Sunflower Oil 1L", "oil-ghee", "Fortune", 136, 165, "#facc15"),
  biscuits: product(5, "biscuits", "E2E Smoke Gluco Biscuits 250g", "biscuits-cookies", "Parle", 35, 45, "#d97706"),
  namkeen: product(6, "namkeen", "E2E Smoke Haldiram Namkeen 200g", "snacks-namkeen", "Haldiram", 72, 90, "#ef4444"),
  milk: product(7, "milk", "E2E Smoke Amul Milk 1L", "dairy", "Amul", 68, 74, "#60a5fa"),
  cheese: product(8, "cheese", "E2E Smoke Cheese Slices 200g", "dairy", "Amul", 128, 150, "#fde047"),
  butter: product(9, "butter", "E2E Smoke Butter 100g", "dairy", "Amul", 58, 66, "#fef08a"),
  breadBiscuits: product(10, "bread/biscuits", "E2E Smoke Bread Biscuits Combo 400g", "bakery", "Modern", 82, 105, "#f97316"),
  healthDrink: product(11, "health drink", "E2E Smoke Health Drink 500g", "health-drinks", "Boost", 238, 275, "#7c2d12"),
  honey: product(12, "honey", "E2E Smoke Honey 250g", "sauces-spreads", "Dabur", 112, 145, "#f59e0b"),
  chips: product(13, "chips", "E2E Smoke Potato Chips 100g", "snacks-namkeen", "Lays", 35, 40, "#f97316"),
  noodles: product(14, "noodles", "E2E Smoke Instant Noodles 70g", "noodles-pasta", "Maggi", 14, 16, "#facc15"),
  chocolateDrink: product(15, "chocolate drink", "E2E Smoke Chocolate Drink 500g", "health-drinks", "Bournvita", 242, 285, "#7f1d1d"),
  cocaCola: product(16, "Coca-Cola", "E2E Smoke Coca-Cola 750ml", "beverages", "Coca-Cola", 38, 45, "#dc2626"),
  turmeric: product(17, "turmeric", "E2E Smoke Turmeric Powder 100g", "masala-spices", "Everest", 36, 48, "#eab308"),
  garamMasala: product(18, "garam masala", "E2E Smoke Garam Masala 100g", "masala-spices", "Catch", 72, 95, "#92400e"),
  chaatMasala: product(19, "chaat masala", "E2E Smoke Chaat Masala 100g", "masala-spices", "MDH", 64, 82, "#b45309"),
  chickenMasala: product(20, "chicken masala", "E2E Smoke Chicken Masala 100g", "masala-spices", "Everest", 78, 99, "#991b1b"),
  rice: product(21, "rice/atta", "E2E Smoke Basmati Rice 5kg", "rice-grains", "Daawat", 418, 499, "#fef3c7"),
  shampoo: product(22, "shampoo", "E2E Smoke Shampoo 180ml", "personal-care", "Head & Shoulders", 165, 190, "#38bdf8"),
  moisturizer: product(23, "moisturizer", "E2E Smoke Moisturizer 100ml", "personal-care", "Nivea", 185, 230, "#93c5fd"),
  soap: product(24, "soap/personal care item", "E2E Smoke Bath Soap 75g", "personal-care", "Lux", 32, 42, "#f9a8d4"),
  detergent: product(25, "detergent/cleaning item", "E2E Smoke Detergent Powder 1kg", "home-care", "Surf Excel", 118, 145, "#2563eb"),
  homeCare: product(26, "home care item", "E2E Smoke Home Cleaner 500ml", "home-care", "Lizol", 92, 115, "#16a34a"),
  toothpaste: product(27, "toothpaste or similar", "E2E Smoke Toothpaste 150g", "personal-care", "Colgate", 78, 95, "#dc2626"),
}

const SCENARIOS: SmokeScenario[] = [
  {
    number: 1,
    name: "Weekend Grocery",
    basketName: "E2E Smoke Basket 01 - Weekend Grocery",
    flyerName: "E2E Smoke Flyer 01 - Weekend Grocery",
    fileSlug: "01-weekend-grocery",
    template: { slug: "weekend-big-deals", name: "Weekend Big Deals", category: "general-grocery" },
    products: [
      PRODUCT_CATALOG.tea,
      PRODUCT_CATALOG.sugar,
      PRODUCT_CATALOG.atta,
      PRODUCT_CATALOG.oil,
      PRODUCT_CATALOG.biscuits,
      PRODUCT_CATALOG.namkeen,
    ],
  },
  {
    number: 2,
    name: "Dairy Breakfast",
    basketName: "E2E Smoke Basket 02 - Dairy Breakfast",
    flyerName: "E2E Smoke Flyer 02 - Dairy Breakfast",
    fileSlug: "02-dairy-breakfast",
    template: { slug: "dairy-breakfast-saver", name: "Dairy & Breakfast Saver", category: "dairy-breakfast" },
    products: [
      PRODUCT_CATALOG.milk,
      PRODUCT_CATALOG.cheese,
      PRODUCT_CATALOG.butter,
      PRODUCT_CATALOG.breadBiscuits,
      PRODUCT_CATALOG.healthDrink,
      PRODUCT_CATALOG.honey,
    ],
  },
  {
    number: 3,
    name: "Snacks Beverages",
    basketName: "E2E Smoke Basket 03 - Snacks Beverages",
    flyerName: "E2E Smoke Flyer 03 - Snacks Beverages",
    fileSlug: "03-snacks-beverages",
    template: { slug: "snack-up-chill-out", name: "Snack Up Chill Out", category: "snacks-namkeen" },
    products: [
      PRODUCT_CATALOG.chips,
      PRODUCT_CATALOG.noodles,
      PRODUCT_CATALOG.chocolateDrink,
      PRODUCT_CATALOG.cocaCola,
      PRODUCT_CATALOG.namkeen,
      PRODUCT_CATALOG.biscuits,
    ],
  },
  {
    number: 4,
    name: "Masala Staples",
    basketName: "E2E Smoke Basket 04 - Masala Staples",
    flyerName: "E2E Smoke Flyer 04 - Masala Staples",
    fileSlug: "04-masala-staples",
    template: { slug: "kitchen-essentials-stock-up", name: "Kitchen Essentials Stock-Up Sale", category: "staples" },
    products: [
      PRODUCT_CATALOG.turmeric,
      PRODUCT_CATALOG.garamMasala,
      PRODUCT_CATALOG.chaatMasala,
      PRODUCT_CATALOG.chickenMasala,
      PRODUCT_CATALOG.rice,
      PRODUCT_CATALOG.oil,
    ],
  },
  {
    number: 5,
    name: "Personal Household",
    basketName: "E2E Smoke Basket 05 - Personal Household",
    flyerName: "E2E Smoke Flyer 05 - Personal Household",
    fileSlug: "05-personal-household",
    template: { slug: "home-care-value-days", name: "Home Care Value Days", category: "home-care" },
    products: [
      PRODUCT_CATALOG.shampoo,
      PRODUCT_CATALOG.moisturizer,
      PRODUCT_CATALOG.soap,
      PRODUCT_CATALOG.detergent,
      PRODUCT_CATALOG.homeCare,
      PRODUCT_CATALOG.toothpaste,
    ],
  },
]

function product(
  index: number,
  requested: string,
  displayName: string,
  category: string,
  brand: string,
  price: number,
  mrp: number,
  color: string
): SmokeProduct {
  return {
    id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    requested,
    displayName,
    category,
    brand,
    price,
    mrp,
    color,
  }
}

function reportPath(filePath: string) {
  return path.relative(process.cwd(), filePath).replace(/\\/g, "/")
}

function repoValue(command: string, fallback = "") {
  try {
    return execSync(command, { cwd: process.cwd(), encoding: "utf8" }).trim()
  } catch {
    return fallback
  }
}

function productImageDataUrl(product: SmokeProduct) {
  const initials = product.requested
    .split(/[^a-z0-9]+/i)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "QA"
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
    <rect width="320" height="320" rx="40" fill="${product.color}"/>
    <rect x="44" y="66" width="232" height="188" rx="24" fill="white" opacity=".92"/>
    <text x="160" y="150" text-anchor="middle" font-family="Arial, sans-serif" font-size="56" font-weight="700" fill="#111827">${initials}</text>
    <text x="160" y="196" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#374151">E2E</text>
  </svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

async function ensureArtifactFolders() {
  await rm(ARTIFACT_ROOT, { recursive: true, force: true })
  await mkdir(GENERATED_FLYERS_DIR, { recursive: true })
  await mkdir(DOWNLOADS_DIR, { recursive: true })
  await mkdir(SCREENSHOTS_DIR, { recursive: true })
}

async function ensureSmokeSeedData(supabaseAdmin: SupabaseClient) {
  const templates = SCENARIOS.map(({ template: scenarioTemplate }, index) => ({
    slug: scenarioTemplate.slug,
    name: scenarioTemplate.name,
    description: "E2E smoke-pack template seed",
    category: scenarioTemplate.category,
    product_slots: 15,
    supports_grid_edit: true,
    is_pro: false,
    badges: index === 0 ? ["hot"] : [],
    sort_order: 900 + index,
  }))

  const templateResult = await supabaseAdmin
    .from("templates")
    .upsert(templates, { onConflict: "slug" })
    .select("slug")
  if (templateResult.error) {
    throw new Error(`Seed templates: ${templateResult.error.message}`)
  }

  const uniqueProducts = Array.from(new Map(Object.values(PRODUCT_CATALOG).map((item) => [item.id, item])).values())
  const imageBankRows = uniqueProducts.map((item) => ({
    id: item.id,
    canonical_name: item.displayName.toLowerCase(),
    display_name: item.displayName,
    category: item.category,
    image_url: productImageDataUrl(item),
    aliases: [item.requested, item.brand, item.displayName],
    brand: item.brand,
    variants: {
      price: item.price,
      mrp: item.mrp,
      source: "e2e-smoke-pack",
    },
  }))

  const imageBankResult = await supabaseAdmin
    .from("image_bank")
    .upsert(imageBankRows, { onConflict: "id" })
    .select("id")
  if (imageBankResult.error) {
    throw new Error(`Seed image bank: ${imageBankResult.error.message}`)
  }
}

function attachScenarioDiagnostics(page: Page) {
  const consoleErrors: string[] = []
  const networkFailures: string[] = []

  const consoleHandler = (message: ConsoleMessage) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text())
    }
  }
  const pageErrorHandler = (error: Error) => {
    consoleErrors.push(error.message)
  }
  const requestFailedHandler = (request: Request) => {
    networkFailures.push(`${request.method()} ${request.url()} failed: ${request.failure()?.errorText ?? "unknown"}`)
  }
  const responseHandler = async (response: Response) => {
    if (response.status() < 500) return
    const request = response.request()
    const isApi = response.url().includes("/api/")
    const body = isApi ? await response.text().catch(() => "") : ""
    networkFailures.push(
      `${request.method()} ${response.url()} returned ${response.status()}${body ? `: ${body.slice(0, 500)}` : ""}`
    )
  }

  page.on("console", consoleHandler)
  page.on("pageerror", pageErrorHandler)
  page.on("requestfailed", requestFailedHandler)
  page.on("response", responseHandler)

  return {
    consoleErrors,
    networkFailures,
    detach() {
      page.off("console", consoleHandler)
      page.off("pageerror", pageErrorHandler)
      page.off("requestfailed", requestFailedHandler)
      page.off("response", responseHandler)
    },
  }
}

async function selectProductFromLookup(page: Page, product: SmokeProduct) {
  await page.getByTestId("lookup-search-input").fill(product.displayName)
  const card = page.locator("[data-testid^='lookup-card-']").filter({ hasText: product.displayName }).first()
  await expect(card, `Lookup result for ${product.displayName}`).toBeVisible({ timeout: 30_000 })
  await card.click()
  await expect(page.getByTestId("lookup-selected-sidebar")).toContainText(product.displayName, { timeout: 10_000 })
}

async function createBasketFromProductSearch(page: Page, scenario: SmokeScenario) {
  await page.goto("/baskets/new")
  await expect(page.getByRole("heading", { name: /new basket|create basket/i })).toBeVisible()
  await page.getByTestId("basket-name").fill(scenario.basketName)
  await page.getByTestId("add-product").click()
  await expect(page.getByRole("heading", { name: /add products to basket/i })).toBeVisible()

  for (const product of scenario.products) {
    await selectProductFromLookup(page, product)
  }

  await page.getByTestId("lookup-add-selected").click()
  await expect(page.getByRole("heading", { name: /add products to basket/i })).toBeHidden({ timeout: 10_000 })

  for (let index = 0; index < scenario.products.length; index += 1) {
    const product = scenario.products[index]
    await expect(page.getByPlaceholder("Product name").nth(index), `Basket row for ${product.displayName}`).toHaveValue(
      product.displayName,
      { timeout: 10_000 }
    )
  }

  await page.getByTestId("save-basket").click()
  await expect(page).toHaveURL(/\/baskets$/, { timeout: 30_000 })
}

async function readBasketByName(supabaseAdmin: SupabaseClient, storeId: string, name: string) {
  const result = await supabaseAdmin
    .from("baskets")
    .select("id, name, store_id")
    .eq("store_id", storeId)
    .eq("name", name)
    .single()
  if (result.error || !result.data) {
    throw new Error(`Read basket "${name}": ${result.error?.message ?? "No basket row"}`)
  }
  return result.data as { id: string; name: string; store_id: string }
}

async function readBasketProductNames(supabaseAdmin: SupabaseClient, basketId: string) {
  const result = await supabaseAdmin
    .from("basket_items")
    .select("product_name")
    .eq("basket_id", basketId)
    .order("position", { ascending: true })
  if (result.error) throw new Error(`Read basket items: ${result.error.message}`)
  return (result.data ?? []).map((row) => String((row as { product_name: string }).product_name))
}

async function createFlyer(page: Page, scenario: SmokeScenario) {
  const response = await page.request.post("/api/flyers/create", {
    data: {
      templateSlug: scenario.template.slug,
      title: scenario.flyerName,
    },
  })
  if (!response.ok()) throw new Error(`Create flyer failed (${response.status()}): ${await response.text()}`)
  const payload = (await response.json()) as { flyerId?: string }
  if (!payload.flyerId) throw new Error("Create flyer returned no flyerId")
  return payload.flyerId
}

async function exportDownload(page: Page, scenario: SmokeScenario, format: "png" | "pdf") {
  const rootPath = path.join(DOWNLOADS_DIR, `${scenario.fileSlug}.${format}`)
  const reviewPath = path.join(GENERATED_FLYERS_DIR, `${scenario.fileSlug}.${format}`)
  if (format === "png") {
    await page.getByTestId("top-whatsapp-menu").locator("summary").click()
    const downloadPromise = page.waitForEvent("download")
    await page.getByTestId("export-png").click()
    const download = await downloadPromise
    await download.saveAs(rootPath)
  } else {
    const pdfButton = page.getByTestId("export-pdf")
    if ((await pdfButton.count()) === 0) return null
    await page.getByTestId("top-print-menu").locator("summary").click()
    const downloadPromise = page.waitForEvent("download")
    await pdfButton.click()
    const download = await downloadPromise
    await download.saveAs(rootPath)
  }
  await copyFile(rootPath, reviewPath)
  return {
    exported: reportPath(rootPath),
    generated: reportPath(reviewPath),
  }
}

async function writeGeneratedFlyerIndex(report: SmokeReport) {
  const generated = report.scenarios.map((scenario) => ({
    name: scenario.name,
    basket_id: scenario.basket_id,
    flyer_id: scenario.flyer_id,
    template: scenario.template,
    files: scenario.generated_flyer_files,
    status: scenario.status,
  }))
  await writeFile(
    path.join(GENERATED_FLYERS_DIR, "index.json"),
    `${JSON.stringify({ generated_at: new Date().toISOString(), flyers: generated }, null, 2)}\n`,
    "utf8"
  )

  const lines = [
    "# E2E Flyer Smoke Pack Generated Flyers",
    "",
    `Generated at: ${new Date().toISOString()}`,
    "",
    "| Scenario | Template | Files | Status |",
    "| --- | --- | --- | --- |",
    ...generated.map((entry) => {
      const files = entry.files.map((file) => `\`${file}\``).join("<br>")
      return `| ${entry.name} | ${entry.template} | ${files || "No export"} | ${entry.status} |`
    }),
    "",
  ]
  await writeFile(path.join(GENERATED_FLYERS_DIR, "README.md"), lines.join("\n"), "utf8")
}

async function writeReport(report: SmokeReport) {
  report.summary.passed = report.scenarios.filter((scenario) => scenario.status === "passed").length
  report.summary.failed = report.scenarios.filter((scenario) => scenario.status === "failed").length
  await writeFile(path.join(ARTIFACT_ROOT, "report.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8")
  await writeGeneratedFlyerIndex(report)
}

async function runScenario(
  page: Page,
  supabaseAdmin: SupabaseClient,
  scenario: SmokeScenario,
  storeId: string
): Promise<ScenarioReport> {
  const diagnostics = attachScenarioDiagnostics(page)
  const report: ScenarioReport = {
    name: scenario.name,
    basket_id: "",
    flyer_id: "",
    template: scenario.template.slug,
    products_requested: scenario.products.map((product) => product.requested),
    products_added: [],
    timings_ms: {
      create_basket: 0,
      open_studio: 0,
      save_flyer: 0,
      export_png: 0,
      export_pdf: 0,
    },
    console_errors: diagnostics.consoleErrors,
    network_failures: diagnostics.networkFailures,
    exported_files: [],
    generated_flyer_files: [],
    screenshots: [],
    status: "failed",
  }

  try {
    let started = Date.now()
    await createBasketFromProductSearch(page, scenario)
    const basket = await readBasketByName(supabaseAdmin, storeId, scenario.basketName)
    report.basket_id = basket.id
    report.products_added = await readBasketProductNames(supabaseAdmin, basket.id)
    expect(report.products_added).toEqual(scenario.products.map((product) => product.displayName))
    report.timings_ms.create_basket = Date.now() - started

    report.flyer_id = await createFlyer(page, scenario)

    started = Date.now()
    await page.goto(`/studio/${report.flyer_id}?basketId=${encodeURIComponent(report.basket_id)}`)
    await expect(page.getByTestId("studio-shell")).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId("zone-hero")).toBeVisible()
    await expect(page.getByTestId("zone-grid")).toBeVisible()
    await expect(page.getByTestId("zone-footer")).toBeVisible()
    for (const product of scenario.products) {
      await expect(page.getByText(product.displayName).first(), `Studio product ${product.displayName}`).toBeVisible({
        timeout: 30_000,
      })
    }
    await expect(page.getByTestId("product-card-0")).toBeVisible()
    report.timings_ms.open_studio = Date.now() - started

    const loadedScreenshot = path.join(SCREENSHOTS_DIR, `${scenario.fileSlug}-studio-loaded.png`)
    await page.screenshot({ path: loadedScreenshot, fullPage: false })
    report.screenshots.push(reportPath(loadedScreenshot))

    started = Date.now()
    await page.getByTestId("save-flyer").click()
    await expect(page.getByText(/^Saved$/i)).toBeVisible({ timeout: 30_000 })
    const flyerResult = await supabaseAdmin
      .from("flyers")
      .select("id, title, product_states, zones, status")
      .eq("id", report.flyer_id)
      .single()
    if (flyerResult.error || !flyerResult.data) {
      throw new Error(`Read saved flyer: ${flyerResult.error?.message ?? "No flyer row"}`)
    }
    const productStateJson = JSON.stringify(flyerResult.data.product_states)
    for (const product of scenario.products) {
      expect(productStateJson).toContain(product.displayName)
    }
    report.timings_ms.save_flyer = Date.now() - started

    const savedScreenshot = path.join(SCREENSHOTS_DIR, `${scenario.fileSlug}-after-save.png`)
    await page.screenshot({ path: savedScreenshot, fullPage: false })
    report.screenshots.push(reportPath(savedScreenshot))

    started = Date.now()
    const png = await exportDownload(page, scenario, "png")
    if (!png) throw new Error("PNG export control was not available")
    report.exported_files.push(png.exported)
    report.generated_flyer_files.push(png.generated)
    report.timings_ms.export_png = Date.now() - started

    started = Date.now()
    const pdf = await exportDownload(page, scenario, "pdf")
    if (pdf) {
      report.exported_files.push(pdf.exported)
      report.generated_flyer_files.push(pdf.generated)
      report.timings_ms.export_pdf = Date.now() - started
    }

    if (report.network_failures.some((failure) => /returned 5\d\d/i.test(failure))) {
      throw new Error(`Scenario had API/server 500 responses: ${report.network_failures.join(" | ")}`)
    }

    report.status = "passed"
  } catch (error) {
    report.status = "failed"
    report.error = error instanceof Error ? error.message : String(error)
    const failureScreenshot = path.join(SCREENSHOTS_DIR, `${scenario.fileSlug}-failure.png`)
    await page.screenshot({ path: failureScreenshot, fullPage: false }).catch(() => undefined)
    report.screenshots.push(reportPath(failureScreenshot))
  } finally {
    diagnostics.detach()
    report.console_errors = diagnostics.consoleErrors
    report.network_failures = diagnostics.networkFailures
  }

  return report
}

test.describe("flyer smoke pack", () => {
  test.skip(
    !RUN_FLYER_SMOKE_PACK,
    "Flyer smoke pack is opt-in. Set RUN_FLYER_SMOKE_PACK=1 to run the full five-flyer export workflow."
  )

  test("creates five baskets, flyers, saves, exports, and records artifacts", async ({
    page,
    supabaseAdmin,
    authenticatedUser,
  }) => {
    await ensureArtifactFolders()
    await ensureSmokeSeedData(supabaseAdmin)

    const report: SmokeReport = {
      started_at: new Date().toISOString(),
      finished_at: "",
      branch: repoValue("git branch --show-current", process.env.GITHUB_REF_NAME ?? ""),
      commit: repoValue("git rev-parse HEAD", process.env.GITHUB_SHA ?? ""),
      summary: {
        total_scenarios: 5,
        passed: 0,
        failed: 0,
      },
      generated_flyers_folder: "artifacts/e2e-flyer-smoke-pack/generated-flyers/",
      scenarios: [],
    }

    try {
      for (const scenario of SCENARIOS) {
        report.scenarios.push(await runScenario(page, supabaseAdmin, scenario, authenticatedUser.storeId))
      }
    } finally {
      report.finished_at = new Date().toISOString()
      await writeReport(report)
    }

    expect(report.scenarios, "All five scenarios should be recorded").toHaveLength(5)
    expect(report.summary.failed, JSON.stringify(report.scenarios, null, 2)).toBe(0)
  })
})
