# E2E TEST PROMPT — automated end-to-end flyer creation tests

Paste this into Codex CLI as a single task. Adds Playwright-based end-to-end test coverage for the full flyer creation flow plus 15 critical paths. Tests are deterministic, run in CI, and produce screenshots + traces for visual review.

---

## 0. PRESERVE — do NOT delete or modify

- Any file in `app/`, `components/`, `lib/`, `supabase/`, `public/`
- All existing `.md` prompt files in repo root
- `package.json` is EXTENDED (add devDeps + scripts), never overwritten
- `tsconfig.json` is EXTENDED if needed for Playwright types
- Existing `lib/core.test.ts` (Vitest unit tests) stays — Playwright is for E2E, Vitest is for unit. They coexist.

You will CREATE files in a new `e2e/` directory and a `playwright.config.ts` at the root. You will NOT modify app source code to make tests pass — if a test fails because of a real bug, report the bug instead of papering over it.

---

## 1. INSTALL

```
npm install -D @playwright/test
npx playwright install chromium firefox webkit
```

Pin to a stable version in `package.json` devDeps: `"@playwright/test": "^1.49.0"`.

Add scripts to `package.json`:

```json
"test:e2e": "playwright test",
"test:e2e:ui": "playwright test --ui",
"test:e2e:headed": "playwright test --headed",
"test:e2e:debug": "playwright test --debug",
"test:e2e:report": "playwright show-report"
```

---

## 2. CREATE `playwright.config.ts` at repo root

```ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [
    ["list"],
    ["html", { outputFolder: "e2e/report", open: "never" }],
    ["json", { outputFile: "e2e/results.json" }],
  ],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3010",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "desktop-firefox", use: { ...devices["Desktop Firefox"], viewport: { width: 1440, height: 900 } } },
    { name: "tablet", use: { ...devices["iPad (gen 7)"] } },
    { name: "mobile", use: { ...devices["iPhone 13"] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm run dev",
        url: "http://localhost:3010",
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
```

---

## 3. DIRECTORY STRUCTURE — create exactly this

```
e2e/
├── fixtures/
│   ├── sample-inventory.csv               # 20-row CSV for import tests
│   ├── sample-logo.png                    # 64×64 PNG for logo upload test
│   ├── sample-product.jpg                 # product photo for library upload test
│   └── README.md                          # how the fixture files were generated
├── pages/
│   ├── AuthPage.ts                        # POM: login/signup interactions
│   ├── TemplatesPage.ts                   # POM: templates browser
│   ├── StudioPage.ts                      # POM: editor interactions
│   ├── InventoryPage.ts                   # POM: inventory + CSV import
│   ├── LibraryPage.ts                     # POM: library uploads
│   └── StorePage.ts                       # POM: store profile form
├── helpers/
│   ├── seed.ts                            # localStorage seeders (store profile, library, etc.)
│   ├── waits.ts                           # waitForFontsReady, waitForPollinations, etc.
│   └── download.ts                        # capture and validate downloaded files
├── tests/
│   ├── 01-auth.spec.ts
│   ├── 02-store-setup.spec.ts
│   ├── 03-inventory-import.spec.ts
│   ├── 04-library-upload.spec.ts
│   ├── 05-pick-template.spec.ts
│   ├── 06-editor-sidebar-routing.spec.ts
│   ├── 07-canvas-selection.spec.ts
│   ├── 08-edit-product-modal.spec.ts
│   ├── 09-language-switch.spec.ts
│   ├── 10-export-png.spec.ts
│   ├── 11-export-pdf.spec.ts
│   ├── 12-whatsapp-share.spec.ts
│   ├── 13-ai-template-generator.spec.ts
│   ├── 14-full-journey.spec.ts            # signup → import → flyer → export, end-to-end
│   └── 15-mobile-responsive.spec.ts
├── visual/                                # baseline screenshots for visual regression
│   └── (auto-generated on first run)
├── report/                                # HTML report output (gitignored)
└── results.json                           # JSON output for CI parsing
```

Add to `.gitignore`:
```
e2e/report/
e2e/results.json
test-results/
playwright-report/
e2e/visual/*-actual.png
e2e/visual/*-diff.png
```

---

## 4. FIXTURES

### `e2e/fixtures/sample-inventory.csv`

```csv
Product Name,SKU,Category,Regular Price,Sale Price,Unit
Fresh Tomato,TOMATO,vegetables,60,45,1 kg
Onion,ONION,vegetables,48,34,1 kg
Potato,POTATO,vegetables,36,25,1 kg
Amul Butter,AMUL-BUTTER,dairy,295,265,500g
Amul Gold Milk,AMUL-MILK-1L,dairy,70,65,1 L
Paneer 200g,PANEER-200G,dairy,110,92,200g
Basmati Rice,BASMATI-RICE,staples,760,649,5 kg
Atta 5kg,ATTA-5KG,staples,340,299,5 kg
Sunflower Oil,SUNFLOWER-OIL,oil,190,164,1 L
Maggi Noodles,MAGGI-NOODLES,snacks,56,48,pack
Lay's Classic,LAYS-CLASSIC,snacks,40,32,pack
Coca-Cola,COCA-COLA,beverages,45,39,750ml
Surf Excel,SURF-EXCEL,household,250,219,1 kg
Harpic 1L,HARPIC-1L,household,215,184,1 L
Colgate 200g,COLGATE-200G,personal,150,129,200g
Eggs Tray (30),EGGS-TRAY-30,dairy,210,179,30 pcs
Banana,BANANA,fruits,60,49,1 dozen
Apple,APPLE,fruits,180,149,1 kg
Watermelon,WATERMELON,fruits,50,35,1 kg
Salmon Fillet,SALMON,seafood,599,499,500g
```

### `e2e/fixtures/sample-logo.png`

Generate a 64×64 transparent PNG with a colored circle. Codex can create it via a small Node script in `e2e/fixtures/generate.ts` using `sharp` (one-time, output committed):

```ts
// e2e/fixtures/generate.ts — run once with `npx tsx e2e/fixtures/generate.ts`
import sharp from "sharp";
import { writeFileSync } from "fs";

await sharp({
  create: { width: 64, height: 64, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
})
  .composite([{
    input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="28" fill="#ED1648"/></svg>`),
    top: 0, left: 0,
  }])
  .png()
  .toFile("e2e/fixtures/sample-logo.png");

// Same approach for sample-product.jpg with a different color/shape
```

If `sharp` is not available, generate manually and commit the PNG/JPG bytes.

---

## 5. HELPERS

### `e2e/helpers/seed.ts`

Seeds localStorage before tests so we don't depend on real backend.

```ts
import { Page } from "@playwright/test";

export async function seedStoreProfile(page: Page, overrides: Partial<StoreSeed> = {}) {
  const profile = {
    name: "Test Mart",
    name_mr: "टेस्ट मार्ट",
    logo_url: "/logos/alphenta-logo.png",
    whatsapp_number: "+91 9876543210",
    address: "MG Road, Pune",
    address_mr: "एमजी रोड, पुणे",
    primary_color: "#ED1648",
    accent_color: "#FFD700",
    default_paper_size: "A4",
    price_code: "MRP",
    currency: "INR",
    default_language: "en",
    disclaimer: "Offers valid while stocks last.",
    ...overrides,
  };
  await page.addInitScript((p) => {
    localStorage.setItem("shelfsnap_store_profile_v1", JSON.stringify(p));
  }, profile);
}

export async function seedLibraryImage(page: Page, name = "Test Photo") {
  await page.addInitScript((n) => {
    const img = {
      id: crypto.randomUUID(),
      name: n,
      dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==",
      createdAt: Date.now(),
    };
    localStorage.setItem("shelfsnap_local_library_v1", JSON.stringify([img]));
  }, name);
}

export type StoreSeed = {
  name: string; name_mr?: string; logo_url: string; whatsapp_number: string;
  address: string; address_mr?: string; primary_color: string; accent_color: string;
  default_paper_size: "A4" | "A5" | "A3"; price_code: string; currency: string;
  default_language: "en" | "mr"; disclaimer: string;
};
```

### `e2e/helpers/waits.ts`

```ts
import { Page, expect } from "@playwright/test";

/** Wait until Devanagari + Latin fonts are fully loaded — critical for Marathi tests */
export async function waitForFontsReady(page: Page) {
  await page.evaluate(() => (document as any).fonts?.ready);
}

/** Pollinations.ai images can take 3-10s on first load. */
export async function waitForPollinationsImage(page: Page, selector: string) {
  await expect(page.locator(selector)).toBeVisible();
  await page.locator(selector).evaluate((img: HTMLImageElement) =>
    img.complete && img.naturalHeight > 0
      ? Promise.resolve()
      : new Promise((res) => { img.onload = () => res(null); img.onerror = () => res(null); })
  );
}

export async function dismissTour(page: Page) {
  // Close any first-time tooltips or welcome banners that block clicks
  const close = page.getByRole("button", { name: /dismiss|skip|got it|close/i }).first();
  if (await close.isVisible().catch(() => false)) await close.click();
}
```

### `e2e/helpers/download.ts`

```ts
import { Page, expect } from "@playwright/test";
import { promises as fs } from "fs";

export async function captureDownload(page: Page, action: () => Promise<void>): Promise<{ path: string; size: number; mime?: string }> {
  const downloadPromise = page.waitForEvent("download");
  await action();
  const download = await downloadPromise;
  const path = await download.path();
  if (!path) throw new Error("No download path");
  const stat = await fs.stat(path);
  return { path, size: stat.size, mime: download.suggestedFilename().split(".").pop() };
}
```

---

## 6. PAGE OBJECT MODELS

Each POM exposes high-level actions for one screen. Keep selectors centralized so refactors are easy.

### `e2e/pages/StudioPage.ts` (example — most complex)

```ts
import { Page, expect, Locator } from "@playwright/test";

export class StudioPage {
  constructor(private page: Page) {}

  // -- navigation
  async open(flyerId = "sample-flyer-1") {
    await this.page.goto(`/studio/${flyerId}`);
    await expect(this.canvas).toBeVisible();
  }

  // -- locators
  get canvas() { return this.page.locator('#flyer-canvas'); }
  get leftSidebar() { return this.page.locator('[data-testid="left-sidebar"]'); }
  get rightPanel() { return this.page.locator('[data-testid="right-panel"]'); }
  toolButton(tool: "templates" | "products" | "images" | "text" | "colors" | "grid" | "store" | "export"): Locator {
    return this.page.locator(`[data-testid="tool-${tool}"]`);
  }
  panelFor(tool: string): Locator {
    return this.page.locator(`[data-testid="panel-${tool}"]`);
  }
  productCard(index: number): Locator {
    return this.canvas.locator('[data-testid^="product-card-"]').nth(index);
  }

  // -- actions
  async clickTool(tool: Parameters<StudioPage["toolButton"]>[0]) {
    await this.toolButton(tool).click();
    await expect(this.panelFor(tool)).toBeVisible();
  }
  async clickHero() {
    await this.canvas.locator('[data-testid="zone-hero"]').click();
  }
  async clickFooter() {
    await this.canvas.locator('[data-testid="zone-footer"]').click();
  }
  async openLanguageSwitcher() {
    return this.page.locator('[data-testid="language-switcher"]');
  }
  async setLanguage(lang: "en" | "mr") {
    await this.page.locator(`[data-testid="lang-${lang}"]`).click();
  }
  async downloadPng() {
    await this.page.locator('[data-testid="export-whatsapp-png"]').click();
  }
  async downloadPdf() {
    await this.page.locator('[data-testid="export-print-pdf"]').click();
  }
}
```

The other POMs (`AuthPage`, `TemplatesPage`, `InventoryPage`, `LibraryPage`, `StorePage`) follow the same pattern. Build them all with similar structure.

**Important:** add `data-testid` attributes to the relevant React components if they don't exist. This is the ONE class of code edits the test work is allowed to make to app source — adding test hooks. Each `data-testid` addition is small, stable, and helps maintainability.

---

## 7. THE 15 TESTS

### `01-auth.spec.ts`
```ts
import { test, expect } from "@playwright/test";
import { AuthPage } from "../pages/AuthPage";

test.describe("Auth", () => {
  test("signup creates store and redirects to /templates", async ({ page }) => {
    const auth = new AuthPage(page);
    await auth.gotoSignup();
    await auth.signup({ storeName: "E2E Mart", email: `e2e+${Date.now()}@test.com`, password: "test1234" });
    await expect(page).toHaveURL(/\/templates/);
    await expect(page.getByText("E2E Mart")).toBeVisible(); // store name in sidebar
  });

  test("login form validates email + password", async ({ page }) => {
    const auth = new AuthPage(page);
    await auth.gotoLogin();
    await auth.submit();
    await expect(page.getByText(/enter a valid email/i)).toBeVisible();
    await expect(page.getByText(/at least 6 characters/i)).toBeVisible();
  });

  test("login button shows spinner while submitting", async ({ page }) => {
    const auth = new AuthPage(page);
    await auth.gotoLogin();
    await auth.fillCredentials("test@test.com", "test1234");
    const submitBtn = page.locator('button[type="submit"]');
    await submitBtn.click();
    await expect(submitBtn.locator(".animate-spin")).toBeVisible();
  });
});
```

### `02-store-setup.spec.ts`
```ts
test("store profile persists across refresh", async ({ page }) => {
  await page.goto("/store");
  await page.getByLabel("Store Name").fill("Persistent Mart");
  await page.getByLabel("WhatsApp Number").fill("+91 9999999999");
  await page.getByLabel("Address", { exact: true }).fill("Test Address");
  await page.getByRole("button", { name: /save/i }).click();
  await expect(page.getByText(/saved/i)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Store Name")).toHaveValue("Persistent Mart");
});
```

### `03-inventory-import.spec.ts`
```ts
test("CSV import adds 20 products with auto-mapped columns", async ({ page }) => {
  await page.goto("/inventory/import");
  const fileChooser = page.waitForEvent("filechooser");
  await page.locator('[data-testid="csv-dropzone"]').click();
  (await fileChooser).setFiles("e2e/fixtures/sample-inventory.csv");
  await expect(page.getByText(/20 rows detected/i)).toBeVisible();
  await page.getByRole("button", { name: /confirm import/i }).click();
  await expect(page).toHaveURL(/\/inventory/);
  await expect(page.locator('[data-testid="product-row"]')).toHaveCount(20);
});
```

### `04-library-upload.spec.ts`
```ts
test("upload image appears in library and persists", async ({ page }) => {
  await page.goto("/library");
  const fileChooser = page.waitForEvent("filechooser");
  await page.locator('[data-testid="library-upload-button"]').click();
  (await fileChooser).setFiles("e2e/fixtures/sample-product.jpg");
  await expect(page.locator('[data-testid="library-image"]').first()).toBeVisible();
  await page.reload();
  await expect(page.locator('[data-testid="library-image"]').first()).toBeVisible();
});

test("paste image from clipboard adds to library", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/library");
  await page.evaluate(async () => {
    const blob = await (await fetch("/logos/alphenta-logo.png")).blob();
    await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
  });
  await page.keyboard.press("Control+V");
  await expect(page.locator('[data-testid="library-image"]')).toHaveCount(1);
});
```

### `05-pick-template.spec.ts`
```ts
test("clicking a template card creates a flyer and opens studio", async ({ page }) => {
  await page.goto("/templates");
  await page.locator('[data-testid="template-card"]').first().click();
  await expect(page).toHaveURL(/\/studio\//);
  await expect(page.locator("#flyer-canvas")).toBeVisible();
});

test("category chips filter templates", async ({ page }) => {
  await page.goto("/templates");
  const allCount = await page.locator('[data-testid="template-card"]').count();
  await page.getByRole("button", { name: /festival/i }).click();
  await page.waitForTimeout(300);
  const festivalCount = await page.locator('[data-testid="template-card"]').count();
  expect(festivalCount).toBeLessThan(allCount);
});
```

### `06-editor-sidebar-routing.spec.ts`
```ts
test("each sidebar tab opens ONLY its own editor in right panel", async ({ page }) => {
  const studio = new StudioPage(page);
  await studio.open();
  const tools = ["templates", "products", "images", "text", "colors", "grid", "store", "export"] as const;
  for (const tool of tools) {
    await studio.clickTool(tool);
    // active panel visible
    await expect(studio.panelFor(tool)).toBeVisible();
    // no other panel visible
    for (const other of tools.filter(t => t !== tool)) {
      await expect(studio.panelFor(other)).not.toBeVisible();
    }
  }
});
```

### `07-canvas-selection.spec.ts`
```ts
test("clicking canvas zones auto-routes activeTool", async ({ page }) => {
  const studio = new StudioPage(page);
  await studio.open();
  await studio.clickHero();
  await expect(studio.panelFor("images")).toBeVisible();
  await studio.productCard(0).click();
  await expect(studio.panelFor("products")).toBeVisible();
  await studio.clickFooter();
  await expect(studio.panelFor("store")).toBeVisible();
});

test("Esc clears selection", async ({ page }) => {
  const studio = new StudioPage(page);
  await studio.open();
  await studio.productCard(0).click();
  await expect(page.locator('[data-testid="selection-outline"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-testid="selection-outline"]')).not.toBeVisible();
});
```

### `08-edit-product-modal.spec.ts`
```ts
test("edit product dialog opens as modal with backdrop", async ({ page }) => {
  const studio = new StudioPage(page);
  await studio.open();
  await studio.productCard(0).locator('[data-testid="action-edit"]').click();
  await expect(page.locator('[role="dialog"]')).toBeVisible();
  await expect(page.locator('[data-testid="dialog-overlay"]')).toBeVisible();
});

test("offer badge size slider updates live preview", async ({ page }) => {
  const studio = new StudioPage(page);
  await studio.open();
  await studio.productCard(0).locator('[data-testid="action-edit"]').click();
  const slider = page.locator('[data-testid="slider-badge-size"]');
  await slider.click(); // focus
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('[data-testid="slider-badge-size-value"]')).toContainText(/\+\d/);
});

test("percentage badge with empty MRP shows amber warning", async ({ page }) => {
  const studio = new StudioPage(page);
  await studio.open();
  await studio.productCard(0).locator('[data-testid="action-edit"]').click();
  await page.getByLabel("MRP", { exact: false }).fill("");
  await page.getByLabel("Percentage").check();
  await expect(page.getByText(/MRP required/i)).toBeVisible();
});
```

### `09-language-switch.spec.ts`
```ts
test("toggle EN → MR changes headline language, prices stay in arabic numerals", async ({ page }) => {
  const studio = new StudioPage(page);
  await studio.open();
  // English baseline
  const headlineEn = await page.locator('[data-testid="hero-headline"]').textContent();
  // Switch
  await studio.setLanguage("mr");
  const headlineMr = await page.locator('[data-testid="hero-headline"]').textContent();
  expect(headlineMr).not.toBe(headlineEn);
  // Devanagari character should appear in headline
  expect(headlineMr).toMatch(/[ऀ-ॿ]/);
  // Prices stay in Arabic numerals
  const priceText = await page.locator('[data-testid^="product-card-"] [data-testid="price"]').first().textContent();
  expect(priceText).toMatch(/₹\d+/);
  expect(priceText).not.toMatch(/[०-९]/); // no Devanagari digits
});

test("Marathi text does NOT get uppercased", async ({ page }) => {
  const studio = new StudioPage(page);
  await studio.open();
  await studio.setLanguage("mr");
  const headline = page.locator('[data-testid="hero-headline"]');
  const transform = await headline.evaluate((el) => getComputedStyle(el).textTransform);
  expect(transform).toBe("none");
});

test("Devanagari font loads only after switching to MR", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => { if (r.url().includes("noto-sans-devanagari")) requests.push(r.url()); });
  const studio = new StudioPage(page);
  await studio.open();
  await page.waitForTimeout(2000);
  expect(requests).toHaveLength(0); // not loaded yet
  await studio.setLanguage("mr");
  await page.waitForTimeout(2000);
  expect(requests.length).toBeGreaterThan(0); // loaded after toggle
});
```

### `10-export-png.spec.ts`
```ts
test("download PNG produces a valid image file", async ({ page }) => {
  const studio = new StudioPage(page);
  await studio.open();
  const { path, size } = await captureDownload(page, () => studio.downloadPng());
  expect(size).toBeGreaterThan(20_000); // >20KB = real image, not blank
  expect(path).toMatch(/\.png$/i);
});

test("exported PNG has no selection outlines or hover icons", async ({ page }) => {
  // Set body class manually to mimic export state, then capture canvas via html-to-image in-browser
  // Compare visible elements: no [data-testid="selection-outline"], no [data-testid^="action-"]
  const studio = new StudioPage(page);
  await studio.open();
  await page.evaluate(() => document.body.classList.add("export-rendering"));
  await expect(page.locator('[data-testid="selection-outline"]')).not.toBeVisible();
  await expect(page.locator('[data-testid^="action-"]')).not.toBeVisible();
});
```

### `11-export-pdf.spec.ts`
```ts
test("download PDF at A4 produces valid PDF", async ({ page }) => {
  const studio = new StudioPage(page);
  await studio.open();
  await page.locator('[data-testid="paper-A4"]').click();
  const { path, size } = await captureDownload(page, () => studio.downloadPdf());
  expect(path).toMatch(/\.pdf$/i);
  expect(size).toBeGreaterThan(30_000);
  // Optional: parse first bytes to confirm PDF magic number "%PDF"
  const buf = await (await import("fs")).promises.readFile(path);
  expect(buf.slice(0, 4).toString()).toBe("%PDF");
});

test("switching to A3 rescales canvas before PDF export", async ({ page }) => {
  const studio = new StudioPage(page);
  await studio.open();
  await page.locator('[data-testid="paper-A3"]').click();
  const bbox = await studio.canvas.boundingBox();
  expect(bbox?.width).toBeGreaterThan(1000); // A3 is wider than A4
});
```

### `12-whatsapp-share.spec.ts`
```ts
test("WhatsApp share opens wa.me link with flyer URL", async ({ page, context }) => {
  const studio = new StudioPage(page);
  await studio.open();
  const popupPromise = context.waitForEvent("page");
  await page.locator('[data-testid="export-whatsapp-share"]').click();
  const popup = await popupPromise;
  expect(popup.url()).toMatch(/^https:\/\/wa\.me\//);
  expect(popup.url()).toContain(encodeURIComponent("flyers-generated"));
});
```

### `13-ai-template-generator.spec.ts`
```ts
test("AI template generator creates a new template (mocked Gemini)", async ({ page }) => {
  // Intercept the API route to return a deterministic blueprint
  await page.route("**/api/generate-template", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        name: "Test Diwali Sale",
        slug: "test-diwali-sale-" + Date.now(),
        category: "festival",
        primary_color: "#9C1C1C",
        accent_color: "#FFD700",
        hero_image_url: "https://image.pollinations.ai/prompt/test",
        product_slots: 6,
        badges: ["new"],
        defaultCopy: { en: { "hero.headline": "TEST DIWALI SALE" } },
      }),
    });
  });
  await page.goto("/templates");
  await page.getByPlaceholder(/diwali|cricket|theme/i).fill("Test Diwali");
  await page.getByRole("button", { name: /^generate/i }).click();
  await expect(page.locator('[data-testid="template-card"]').first()).toContainText(/Test Diwali/);
});
```

### `14-full-journey.spec.ts` — the headline E2E
```ts
test("complete signup → store setup → CSV import → flyer creation → PNG export in under 90s", async ({ page }) => {
  test.setTimeout(90_000);

  // 1. Signup
  await page.goto("/signup");
  await page.getByLabel("Store Name").fill("Journey Mart");
  await page.getByLabel("Email").fill(`journey+${Date.now()}@test.com`);
  await page.getByLabel("Password").fill("test1234");
  await page.getByRole("button", { name: /create/i }).click();
  await expect(page).toHaveURL(/\/templates/);

  // 2. Visit store, complete profile
  await page.goto("/store");
  await page.getByLabel("WhatsApp Number").fill("+91 9876543210");
  await page.getByLabel("Address", { exact: true }).fill("Journey Road, Pune");
  await page.getByRole("button", { name: /save/i }).click();

  // 3. Import CSV
  await page.goto("/inventory/import");
  const fc = page.waitForEvent("filechooser");
  await page.locator('[data-testid="csv-dropzone"]').click();
  (await fc).setFiles("e2e/fixtures/sample-inventory.csv");
  await page.getByRole("button", { name: /confirm/i }).click();
  await expect(page.locator('[data-testid="product-row"]')).toHaveCount(20);

  // 4. Create flyer
  await page.goto("/templates");
  await page.locator('[data-testid="template-card"]').first().click();
  await expect(page.locator("#flyer-canvas")).toBeVisible();

  // 5. Adjust one slider (Edit Product modal)
  await page.locator('[data-testid^="product-card-"]').first().locator('[data-testid="action-edit"]').click();
  await page.locator('[data-testid="slider-name-font-size"]').click();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: /save changes/i }).click();

  // 6. Export PNG
  const { size } = await captureDownload(page, async () => {
    await page.locator('[data-testid="export-whatsapp-png"]').click();
  });
  expect(size).toBeGreaterThan(20_000);
});
```

### `15-mobile-responsive.spec.ts`
```ts
test.use({ ...devices["iPhone 13"] });

test("no horizontal scroll on /templates, /studio, /inventory", async ({ page }) => {
  const urls = ["/templates", "/inventory", "/library"];
  for (const url of urls) {
    await page.goto(url);
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    expect(hasOverflow, `${url} has horizontal scroll`).toBe(false);
  }
});

test("studio editor opens right panel as sheet on mobile", async ({ page }) => {
  await page.goto("/studio/sample-flyer-1");
  // Right panel hidden by default on mobile
  await expect(page.locator('[data-testid="right-panel"]')).not.toBeVisible();
  // Tap the Settings sheet trigger
  await page.locator('[data-testid="open-settings-sheet"]').tap();
  await expect(page.locator('[role="dialog"][data-testid="settings-sheet"]')).toBeVisible();
});

test("touch targets are at least 44×44 px", async ({ page }) => {
  await page.goto("/templates");
  const buttons = await page.locator("button:visible").all();
  for (const btn of buttons.slice(0, 10)) { // sample first 10
    const box = await btn.boundingBox();
    if (!box) continue;
    expect(box.width).toBeGreaterThanOrEqual(40);
    expect(box.height).toBeGreaterThanOrEqual(40);
  }
});
```

---

## 8. ADD `data-testid` ATTRIBUTES TO APP CODE

The tests rely on stable test IDs. Add these to the corresponding components — they are tiny, harmless additions:

| Location | Attribute |
|---|---|
| Each sidebar tool button | `data-testid="tool-{templates|products|images|text|colors|grid|store|export}"` |
| Each right-panel root | `data-testid="panel-{tool}"` |
| Canvas wrapper | `id="flyer-canvas"` (already exists) |
| Each zone wrapper | `data-testid="zone-{hero|grid|footer}"` |
| Each product card | `data-testid="product-card-{index}"` |
| Product card action icons | `data-testid="action-{edit|swap|colors|remove}"` |
| Selection outline element | `data-testid="selection-outline"` |
| Each editor slider | `data-testid="slider-{name}"` and `data-testid="slider-{name}-value"` for label |
| Paper size buttons | `data-testid="paper-{A5|A4|A3}"` |
| Export buttons | `data-testid="export-{whatsapp-png|whatsapp-pdf|print-png|print-pdf|whatsapp-share}"` |
| Language switcher buttons | `data-testid="lang-{en|mr}"` and container `data-testid="language-switcher"` |
| CSV dropzone | `data-testid="csv-dropzone"` |
| Library image cards | `data-testid="library-image"` |
| Library upload button | `data-testid="library-upload-button"` |
| Inventory rows | `data-testid="product-row"` |
| Template browser cards | `data-testid="template-card"` |
| Dialog backdrop | `data-testid="dialog-overlay"` |
| Settings sheet trigger (mobile) | `data-testid="open-settings-sheet"` |
| Hero headline element | `data-testid="hero-headline"` |
| Per-product price element | `data-testid="price"` |

These are non-visual attributes — they don't affect styling or behavior, only enable selectors.

---

## 9. GITHUB ACTIONS CI WORKFLOW (optional but recommended)

Create `.github/workflows/e2e.yml`:

```yaml
name: E2E Tests
on: [push, pull_request]
jobs:
  e2e:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm run build
      - run: npm run test:e2e
      - if: always()
        uses: actions/upload-artifact@v4
        with:
          name: playwright-report
          path: e2e/report
          retention-days: 14
```

---

## 10. ACCEPTANCE CRITERIA — Codex must verify

1. `npm run test:e2e` runs all 15 spec files locally.
2. Local dev server auto-starts via `webServer` config; no manual setup needed.
3. Full journey test (`14-full-journey.spec.ts`) completes in under 90 seconds.
4. Auth, store, CSV import, library upload, template pick, sidebar routing, canvas selection, edit modal, language switch, PNG export, PDF export, WhatsApp share, AI generator, mobile — all 15 pass on `desktop-chrome` project.
5. Mobile project (`mobile`) passes the mobile-specific spec.
6. PNG download is >20KB; PDF download is valid PDF (starts with `%PDF`).
7. Marathi test confirms: Devanagari character appears in headline, prices stay Arabic numerals, no `text-transform: uppercase`, font lazy-loads only on switch.
8. HTML report generates at `e2e/report/index.html` and is openable.
9. Visual selectors use `data-testid` — no fragile text/role-based selectors for critical paths.
10. Tests do NOT depend on real backend or external API; Pollinations images are awaited gracefully with timeouts; Gemini is mocked via `page.route`.
11. `npm run build` still succeeds. No app source code is modified except adding `data-testid` attributes.
12. CI workflow file is committed and works on first push.

---

## 11. PROCESS RULES

- **Add `data-testid` attributes to existing components** as needed (only test hooks, no logic changes).
- **Do not paper over real bugs.** If a test reveals broken behavior, fix the bug in app code and mark the commit `fix(...)`, separately from the test commit.
- **Six commits**, in this order:
  1. `chore(e2e): install playwright + config`
  2. `chore(e2e): fixtures + helpers + POMs`
  3. `feat(testids): add data-testid attributes across app`
  4. `test(e2e): auth + store + inventory + library specs`
  5. `test(e2e): editor + canvas + modal + language specs`
  6. `test(e2e): export + share + ai + journey + mobile specs + CI`
- **Report after each commit.** One-line summary.

Ship it.
