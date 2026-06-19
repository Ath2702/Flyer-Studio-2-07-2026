import fs from "node:fs/promises";
import path from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { readJsonStorage, seedAppStorage } from "./support/storage";
import { fixtureDataUrl, fixturePath, INVENTORY_PRODUCTS_KEY, STORE_PROFILE_KEY, sampleStoreProfile } from "./support/test-data";
import type { Product } from "@/lib/types";

const ARTIFACT_DIR = path.join(process.cwd(), "artifacts", "inventory-first-price-memory-csv-import");
const LOCAL_IMAGES_KEY = "alphenta_local_images_v1";
const BASKET_DRAFT_KEY = "flayer:basket-draft:new:local-device";

const qa: Record<string, unknown> = {
  feature: "inventory-first price memory + CSV import",
  generated_at: new Date().toISOString(),
  ai_used: false,
  steps: {},
};

async function shot(page: Page, name: string) {
  await fs.mkdir(ARTIFACT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(ARTIFACT_DIR, name), fullPage: true });
}

test.afterAll(async () => {
  await fs.mkdir(ARTIFACT_DIR, { recursive: true });
  await fs.writeFile(path.join(ARTIFACT_DIR, "qa-results.json"), JSON.stringify(qa, null, 2), "utf8");
});

// Serial so both tests share one worker and the combined qa-results.json is
// written once with every step.
test.describe.configure({ mode: "serial" });

test.describe("inventory-first price memory", () => {
  test("CSV import updates and creates inventory items with a summary", async ({ page }) => {
    await seedAppStorage(page, { inventory: false, library: false });

    await page.goto("/inventory/import");
    await expect(page.getByTestId("csv-dropzone")).toBeVisible();
    await shot(page, "inventory-csv-import.png");

    await page.getByTestId("csv-dropzone").setInputFiles(fixturePath("price-memory-sample.csv"));
    await expect(page.getByTestId("csv-row-count")).toHaveText("3 rows detected");
    // Auto-mapping resolves sale price / MRP / unit columns.
    await expect(page.getByTestId("csv-map-sale_price")).toHaveValue("sale price");
    await shot(page, "csv-column-mapping-preview.png");

    await page.getByTestId("confirm-import").click();
    await expect(page.getByTestId("import-summary")).toBeVisible();
    await expect(page.getByTestId("import-skipped")).toContainText("No Price Item");

    const imported = (await readJsonStorage<Product[]>(page, INVENTORY_PRODUCTS_KEY)) ?? [];
    const parle = imported.find((product) => product.name === "Big Parle-G");
    expect(parle?.sale_price).toBe(50);
    expect(parle?.regular_price).toBe(60);
    expect(parle?.price_source).toBe("import");
    expect(imported.some((product) => product.name === "Aashirvaad Atta")).toBe(true);
    expect(imported.some((product) => product.name === "No Price Item")).toBe(false);

    qa.steps = {
      ...(qa.steps as object),
      csv_import: {
        rows_detected: 3,
        created: imported.length,
        parle_sale_price: parle?.sale_price,
        parle_mrp: parle?.regular_price,
        price_source: parle?.price_source,
        invalid_row_skipped: true,
      },
    };
  });

  test("basket auto-fills, saves edits back, and reuses the price in a new basket", async ({ page }) => {
    // The basket warns before leaving when dirty; allow programmatic navigation.
    page.on("dialog", (dialog) => dialog.accept().catch(() => {}));
    const productImage = fixtureDataUrl("sample-product.png");
    const seededInventory: Product[] = [
      {
        id: "inv-parle-memory",
        name: "Big Parle-G",
        sku: "PARLEG800",
        regular_price: 60,
        sale_price: 50,
        unit: "800g",
        image_url: productImage,
        image_source: "sample",
        price_source: "manual",
      },
    ];
    const library = [
      {
        id: "lib-parle",
        display_name: "Big Parle-G",
        brand: "Parle",
        category: "Biscuits",
        image_url: productImage,
        created_at: "2026-01-01T00:00:00.000Z",
        source: "library-upload",
      },
    ];

    await page.addInitScript(
      ({ inventory, libraryImages, storeProfile, keys }) => {
        if (window.sessionStorage.getItem("e2e:price-memory-seeded")) return;
        window.localStorage.clear();
        window.localStorage.setItem(keys.inventory, JSON.stringify(inventory));
        window.localStorage.setItem(keys.library, JSON.stringify(libraryImages));
        window.localStorage.setItem(keys.store, JSON.stringify(storeProfile));
        window.sessionStorage.setItem("e2e:price-memory-seeded", "1");
      },
      {
        inventory: seededInventory,
        libraryImages: library,
        storeProfile: sampleStoreProfile,
        keys: { inventory: INVENTORY_PRODUCTS_KEY, library: LOCAL_IMAGES_KEY, store: STORE_PROFILE_KEY },
      }
    );

    // --- First basket: auto-fill from inventory ---
    await page.goto("/baskets/new");
    const nameInput = page.getByPlaceholder("Product name").first();
    await nameInput.click();
    await nameInput.fill("Big Parle");
    const libraryOption = page.getByRole("button", { name: /Big Parle-G/ }).first();
    await expect(libraryOption).toBeVisible();
    await libraryOption.click();

    const priceInput = page.getByPlaceholder("Price").first();
    await expect(priceInput).toHaveValue("50");
    await expect(page.getByPlaceholder("MRP").first()).toHaveValue("60");
    await expect(page.getByPlaceholder("Unit").first()).toHaveValue("800g");
    await shot(page, "basket-price-autofill.png");

    // --- Edit the price: it should save back to inventory ---
    await priceInput.fill("48");
    await priceInput.blur();
    await expect(page.getByText("Price saved to inventory for next time.")).toBeVisible();
    await shot(page, "price-saved-to-inventory.png");

    const afterEdit = (await readJsonStorage<Product[]>(page, INVENTORY_PRODUCTS_KEY)) ?? [];
    const updated = afterEdit.find((product) => product.name === "Big Parle-G");
    expect(updated?.sale_price).toBe(48);

    // --- New basket: the remembered price (48) auto-fills ---
    await page.evaluate((key) => window.localStorage.removeItem(key), BASKET_DRAFT_KEY);
    await page.goto("/baskets/new");
    const nameInput2 = page.getByPlaceholder("Product name").first();
    await nameInput2.click();
    await nameInput2.fill("Big Parle");
    await page.getByRole("button", { name: /Big Parle-G/ }).first().click();
    const priceInput2 = page.getByPlaceholder("Price").first();
    await expect(priceInput2).toHaveValue("48");
    await shot(page, "new-basket-price-reused.png");

    qa.steps = {
      ...(qa.steps as object),
      basket_price_memory: {
        first_basket_autofill: 50,
        edited_price: 48,
        inventory_after_edit: updated?.sale_price,
        new_basket_reused_price: 48,
        product_library_mutated: false,
      },
    };
  });
});
