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
    await expect(inventory.rows).toHaveCount(4);

    await inventory.rows.first().getByRole("spinbutton").fill("501");
    let products = await readJsonStorage<Product[]>(page, INVENTORY_PRODUCTS_KEY);
    expect(products?.[0].sale_price).toBe(501);

    await inventory.rows.first().getByLabel(/delete product/i).click();
    await expect(inventory.rows).toHaveCount(3);
    products = await readJsonStorage<Product[]>(page, INVENTORY_PRODUCTS_KEY);
    expect(products).toHaveLength(3);
  });
});
