import { expect, test } from "@playwright/test";

import { LibraryPage } from "./page-objects/library.page";
import { readJsonStorage, seedAppStorage } from "./support/storage";
import { LOCAL_IMAGES_KEY } from "./support/test-data";

test.describe("image library", () => {
  test("uploads images into local library storage", async ({ page }) => {
    await seedAppStorage(page, { inventory: false, library: false });
    const library = new LibraryPage(page);

    await library.goto();
    await library.uploadImage();

    await expect(library.images).toHaveCount(1);
    const images = await readJsonStorage<Array<{ display_name: string; source: string }>>(page, LOCAL_IMAGES_KEY);
    expect(images).toHaveLength(1);
    expect(images?.[0]).toMatchObject({
      display_name: "sample-product",
      source: "library-upload",
    });
  });
});
