import { expect, type Locator, type Page } from "@playwright/test";

export type EditorTool = "templates" | "text" | "colors" | "products" | "images" | "grid" | "store" | "export";

export class StudioPage {
  constructor(private readonly page: Page) {}

  canvas = this.page.locator("#flyer-canvas");

  async goto(flyerId = "demo-flyer") {
    await this.page.goto(`/studio/${flyerId}`, { waitUntil: "domcontentloaded" });
    await expect(this.canvas).toBeVisible({ timeout: 30_000 });
  }

  tool(toolName: EditorTool) {
    return this.page.getByTestId(`tool-${toolName}`).filter({ visible: true }).first();
  }

  panel(toolName: EditorTool) {
    return this.page.getByTestId(`panel-${toolName}`).filter({ visible: true }).first();
  }

  productCard(index = 0) {
    return this.page.getByTestId(`product-card-${index}`);
  }

  async openTool(toolName: EditorTool): Promise<Locator> {
    await this.tool(toolName).click();
    const panel = this.panel(toolName);
    await expect(panel).toBeVisible();
    return panel;
  }

  async selectFirstProduct() {
    const card = this.productCard(0);
    await card.click({ position: { x: 5, y: 5 } });
    await expect(this.page.getByTestId("selection-outline").first()).toBeVisible();
  }

  async setLanguage(language: "en" | "mr") {
    await this.page.getByTestId(`lang-${language}`).click();
  }

  async openSettingsSheet() {
    await this.page.getByTestId("open-settings-sheet").filter({ visible: true }).first().click();
    await expect(this.page.getByTestId("settings-sheet").filter({ visible: true }).first()).toBeVisible();
  }

  async expectExportChromeHidden() {
    await this.page.evaluate(() => document.body.classList.add("export-rendering"));
    await expect(this.page.getByTestId("selection-outline").first()).toBeHidden();
    await expect(this.page.getByTestId("product-action-edit").first()).toBeHidden();
    await this.page.evaluate(() => document.body.classList.remove("export-rendering"));
  }
}
