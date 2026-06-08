import { expect, test } from "@playwright/test";

import { InventoryPage } from "./page-objects/inventory.page";
import { readJsonStorage, seedAppStorage } from "./support/storage";
import { INVENTORY_PRODUCTS_KEY } from "./support/test-data";
import type { Product } from "@/lib/types";

test.describe("inventory", () => {
  test("edits and deletes seeded products", async ({ page }) => {
    await seedAppStorage(page);
    const inventory = new InventoryPage(page);

    await inventory.goto();
    const seededRow = inventory.rowByProductId("e2e-rice");
    await expect(seededRow).toBeVisible();

    await seededRow.getByRole("spinbutton").fill("501");
    let products = await readJsonStorage<Product[]>(page, INVENTORY_PRODUCTS_KEY);
    expect(products?.find((product) => product.id === "e2e-rice")?.sale_price).toBe(501);

    await seededRow.getByLabel(/delete product/i).click();
    await expect(seededRow).toBeHidden();
    products = await readJsonStorage<Product[]>(page, INVENTORY_PRODUCTS_KEY);
    expect(products?.some((product) => product.id === "e2e-rice")).toBe(false);
  });
});
