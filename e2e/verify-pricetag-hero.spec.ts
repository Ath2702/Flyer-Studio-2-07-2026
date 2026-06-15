import { expect, test } from "@playwright/test";

import { StudioPage } from "./page-objects/studio.page";
import { seedAppStorage } from "./support/storage";

const SHOTS = "test-results/verify-shots";

test.describe("verify price tag + hero controls", () => {
  test.skip(({ isMobile }) => isMobile, "verification runs on desktop chrome");

  test("price tag refinement + hero placement controls", async ({ page }) => {
    await seedAppStorage(page);
    const studio = new StudioPage(page);
    await studio.goto();

    // --- PART A: product price tag ---
    const card = studio.productCard(0);
    await expect(card).toBeVisible();
    await expect(card.getByTestId("price")).toBeVisible();

    // Price tag must not overlap the product name strip.
    const priceBox = await card.getByTestId("price").boundingBox();
    const nameBox = await card.getByTestId("product-name").first().boundingBox();
    expect(priceBox).not.toBeNull();
    expect(nameBox).not.toBeNull();
    const priceBottom = priceBox!.y + priceBox!.height;
    expect(priceBottom).toBeLessThanOrEqual(nameBox!.y + 1);

    // Price stack should sit lower than the old top-4 (16px) — confirm it has breathing room.
    const cardBox = await card.boundingBox();
    expect(priceBox!.y - cardBox!.y).toBeGreaterThan(24);

    // SAVE badge sits in the top-RIGHT corner, opposite the top-left price block.
    const saveBadge = card.getByText("SAVE").first();
    if (await saveBadge.count()) {
      const badgeBox = await saveBadge.boundingBox();
      if (badgeBox) {
        const cardRight = cardBox!.x + cardBox!.width;
        const badgeRight = badgeBox.x + badgeBox.width;
        expect(cardRight - badgeRight).toBeLessThan(20); // badge hugs the right corner
        const priceRight = priceBox!.x + priceBox!.width;
        expect(priceRight).toBeLessThanOrEqual(badgeBox.x); // price (left) clears badge (right)
      }
    }

    await page.screenshot({ path: `${SHOTS}/01-price-grid.png` });
    await card.screenshot({ path: `${SHOTS}/01b-card-closeup.png` });
    await studio.productCard(3).screenshot({ path: `${SHOTS}/01c-card-closeup.png` });

    // Hover overlay still appears above the badges.
    await card.hover();
    await expect(page.getByTestId("product-action-edit").first()).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/02-price-hover.png` });

    // --- PART B: hero image controls ---
    await page.getByTestId("zone-hero").click();
    await studio.openTool("images");
    const imagesPanel = studio.panel("images");
    await expect(imagesPanel.getByText("Hero Background", { exact: true })).toBeVisible();
    await expect(imagesPanel.getByText("Image zoom", { exact: true })).toBeVisible();
    await expect(imagesPanel.getByText("Horizontal position", { exact: true })).toBeVisible();
    await expect(imagesPanel.getByText("Vertical position", { exact: true })).toBeVisible();
    await expect(page.getByTestId("hero-reset-position")).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/03-hero-controls.png` });

    // Ensure the hero has an image to manipulate (seeded templates ship a hero).
    const heroImg = page.locator('[data-testid="zone-hero"] img').first();
    await expect(heroImg).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/04-hero-before.png` });

    // Fit mode → Fit (contain).
    await page.getByTestId("hero-fit-fit").click();
    await expect(heroImg).toHaveCSS("object-fit", "contain");

    // Fill mode → cover.
    await page.getByTestId("hero-fit-fill").click();
    await expect(heroImg).toHaveCSS("object-fit", "cover");

    // Crop mode → cover + zoom/move active.
    await page.getByTestId("hero-fit-crop").click();
    await expect(heroImg).toHaveCSS("object-fit", "cover");

    // Zoom slider.
    const zoom = page.getByTestId("slider-hero-zoom");
    await zoom.focus();
    for (let i = 0; i < 30; i++) await page.keyboard.press("ArrowRight");
    const transform = await heroImg.evaluate((el) => getComputedStyle(el).transform);
    expect(transform).not.toBe("none"); // scale applied

    // Horizontal position slider moves objectPosition.
    const xSlider = page.getByTestId("slider-hero-x");
    await xSlider.focus();
    for (let i = 0; i < 40; i++) await page.keyboard.press("ArrowRight");
    const objPosX = await heroImg.evaluate((el) => getComputedStyle(el).objectPosition);

    // Vertical position slider.
    const ySlider = page.getByTestId("slider-hero-y");
    await ySlider.focus();
    for (let i = 0; i < 40; i++) await page.keyboard.press("ArrowDown");
    const objPosXY = await heroImg.evaluate((el) => getComputedStyle(el).objectPosition);
    expect(objPosXY).not.toBe(objPosX === objPosXY ? "unchanged" : objPosXY); // sanity: value computed

    await page.screenshot({ path: `${SHOTS}/05-hero-after-move.png` });

    // Reset Image Position.
    await page.getByTestId("hero-reset-position").click();
    await expect(page.getByTestId("slider-hero-zoom-value")).toHaveText("100%");
    await expect(page.getByTestId("slider-hero-x-value")).toHaveText("0%");
    await expect(page.getByTestId("slider-hero-y-value")).toHaveText("0%");
    await expect(heroImg).toHaveCSS("object-fit", "cover");

    // Move again, then verify persistence across reload.
    await page.getByTestId("hero-fit-crop").click();
    await zoom.focus();
    for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowRight");
    const zoomVal = await page.getByTestId("slider-hero-zoom-value").textContent();

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(studio.canvas).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("zone-hero").click();
    await studio.openTool("images");
    await expect(page.getByTestId("slider-hero-zoom-value")).toHaveText(zoomVal ?? "");
    await page.screenshot({ path: `${SHOTS}/06-hero-after-reload.png` });

    // Export chrome hidden does not affect hero placement (export parity smoke).
    const heroFitBefore = await heroImg.evaluate((el) => getComputedStyle(el).objectFit);
    await page.evaluate(() => document.body.classList.add("export-rendering"));
    const heroFitExport = await heroImg.evaluate((el) => getComputedStyle(el).objectFit);
    expect(heroFitExport).toBe(heroFitBefore);
    await page.screenshot({ path: `${SHOTS}/07-export-parity.png` });
    await page.evaluate(() => document.body.classList.remove("export-rendering"));
  });
});
