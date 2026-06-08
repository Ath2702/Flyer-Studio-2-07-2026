import { expect, type Page } from "@playwright/test";

import { fixturePath } from "../support/test-data";

export class LibraryPage {
  constructor(private readonly page: Page) {}

  images = this.page.getByTestId("library-image");

  async goto() {
    await this.page.goto("/library");
    await expect(this.page.getByRole("heading", { name: /your image library/i })).toBeVisible();
  }

  async uploadImage(fileName = "sample-product.png") {
    await this.page.getByTestId("library-upload-button").setInputFiles(fixturePath(fileName));
  }
}
