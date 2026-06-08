import type { Page } from "@playwright/test";

import {
  AI_TEMPLATES_KEY,
  INVENTORY_PRODUCTS_KEY,
  LOCAL_IMAGES_KEY,
  STORE_PROFILE_KEY,
  bilingualAiTemplate,
  productsWithImages,
  sampleLibraryImages,
  sampleStoreProfile,
} from "./test-data";

interface SeedOptions {
  store?: boolean;
  inventory?: boolean;
  library?: boolean;
  aiTemplates?: boolean;
}

export async function seedAppStorage(page: Page, options: SeedOptions = {}) {
  const {
    store = true,
    inventory = true,
    library = true,
    aiTemplates = false,
  } = options;

  const entries: Record<string, unknown> = {};
  if (store) entries[STORE_PROFILE_KEY] = sampleStoreProfile;
  if (inventory) entries[INVENTORY_PRODUCTS_KEY] = productsWithImages();
  if (library) entries[LOCAL_IMAGES_KEY] = sampleLibraryImages();
  if (aiTemplates) entries[AI_TEMPLATES_KEY] = [bilingualAiTemplate()];

  await page.addInitScript((storedEntries) => {
    window.localStorage.clear();
    for (const [key, value] of Object.entries(storedEntries as Record<string, unknown>)) {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  }, entries);
}

export async function clearAppStorage(page: Page) {
  await page.addInitScript(() => window.localStorage.clear());
}

export async function readJsonStorage<T>(page: Page, key: string): Promise<T | null> {
  return page.evaluate((storageKey) => {
    const raw = window.localStorage.getItem(storageKey);
    return raw ? (JSON.parse(raw) as T) : null;
  }, key);
}
