import { expect, type Page } from "@playwright/test";

import { fixturePath } from "../support/test-data";

export class InventoryPage {
  constructor(private readonly page: Page) {}

  rows = this.page.getByTestId("inventory-row");

  rowByProductId(productId: string) {
    return this.page.locator(`[data-testid="inventory-row"][data-product-id="${productId}"]`);
  }

  async goto() {
    await this.page.goto("/inventory");
    await expect(this.page.getByRole("heading", { name: /inventory/i })).toBeVisible();
  }

  async gotoImport() {
    await this.page.goto("/inventory/import");
    await expect(this.page.getByTestId("csv-dropzone")).toBeVisible();
  }

  async uploadCsv(fileName = "products.csv") {
    await this.page.getByTestId("csv-dropzone").setInputFiles(fixturePath(fileName));
  }

  async confirmImport() {
    await this.page.getByTestId("confirm-import").click();
    await this.page.waitForURL(/\/inventory$/);
  }
}
