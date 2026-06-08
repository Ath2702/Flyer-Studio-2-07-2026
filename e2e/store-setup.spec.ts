import { expect, test } from "@playwright/test";

import { StorePage } from "./page-objects/store.page";
import { readJsonStorage, seedAppStorage } from "./support/storage";
import { STORE_PROFILE_KEY } from "./support/test-data";

test.describe("store setup", () => {
  test("saves the store profile used by flyers", async ({ page }) => {
    await seedAppStorage(page, { inventory: false, library: false });
    const store = new StorePage(page);

    await store.goto();
    await store.saveName("Updated E2E Fresh Mart");

    const stored = await readJsonStorage<{ name: string }>(page, STORE_PROFILE_KEY);
    expect(stored?.name).toBe("Updated E2E Fresh Mart");
  });
});
