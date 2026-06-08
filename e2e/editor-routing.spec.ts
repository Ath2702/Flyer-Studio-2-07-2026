import { expect, test } from "@playwright/test";

import { StudioPage, type EditorTool } from "./page-objects/studio.page";
import { seedAppStorage } from "./support/storage";

test.describe("editor routing and panels", () => {
  test.skip(({ isMobile }) => isMobile, "desktop side panel workflow is covered separately from mobile settings sheet");

  test("routes sidebar tools to the matching editor panels", async ({ page }) => {
    await seedAppStorage(page);
    const studio = new StudioPage(page);
    const tools: EditorTool[] = ["templates", "products", "images", "text", "colors", "grid", "store", "export"];

    await studio.goto();

    for (const tool of tools) {
      await studio.openTool(tool);
      await expect(studio.tool(tool)).toHaveAttribute("aria-current", "page");
    }
  });
});
