import { expect, test } from "@playwright/test";

import { InventoryPage } from "./page-objects/inventory.page";
import { readJsonStorage, seedAppStorage } from "./support/storage";
import { INVENTORY_PRODUCTS_KEY } from "./support/test-data";
import type { Product } from "@/lib/types";

test.describe("inventory import", () => {
  test("imports CSV rows into local inventory storage", async ({ page }) => {
    await seedAppStorage(page, { inventory: false, library: false });
    const inventory = new InventoryPage(page);

    await inventory.gotoImport();
    await inventory.uploadCsv();
    await expect(page.getByTestId("csv-row-count")).toHaveText("6 rows detected");

    await inventory.confirmImport();
    const products = await readJsonStorage<Product[]>(page, INVENTORY_PRODUCTS_KEY);

    expect(products).toHaveLength(6);
    expect(products?.[0]).toMatchObject({
      name: "E2E Basmati Rice",
      sku: "E2E-RICE-5KG",
      sale_price: 549,
    });
    await expect(inventory.rowByProductId("csv-e2e-rice-5kg-1")).toBeVisible();
    await expect(inventory.rowByProductId("csv-e2e-tea-6")).toBeVisible();
  });
});
