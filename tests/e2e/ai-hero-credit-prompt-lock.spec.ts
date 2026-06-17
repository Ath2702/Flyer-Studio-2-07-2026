import { expect, test } from "../helpers/e2e-fixtures"
import { createBasketDirectly } from "../helpers/e2e-actions"
import { readUsageLogs } from "../helpers/supabase-test-client"

const mockedCopy = {
  offer_headline: "WEEKEND DAILY STAPLES",
  offer_subheadline: "Atta, rice, dal, oil and grocery essentials",
  offer_date_text: "Valid this weekend",
  primary_color: "#E53935",
  accent_color: "#FFD600",
  card_background_color: "#FFF7ED",
  product_area_background: "#FDE68A",
  footer_background_color: "#7F1D1D",
  footer_text_color: "#FFFFFF",
  price_badge_color: "#DC2626",
  offer_badge_color: "#16A34A",
  palette: {
    primary_color: "#E53935",
    accent_color: "#FFD600",
    grid_bg: "#FDE68A",
    card_bg: "#FFF7ED",
    grid_border_color: "#F97316",
    price_badge_color: "#DC2626",
    discount_badge_bg: "#16A34A",
    footer_bg: "#7F1D1D",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FFD600",
  },
  recommended_layout: "uniform-grid",
}

const transparentPngDataUrl =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII="

test.describe("AI hero generation credit and prompt lock", () => {
  test("mocks AI provider by default and verifies basket/category data is sent to the AI route", async ({
    page,
    supabaseAdmin,
    testData,
    authenticatedUser,
  }) => {
    test.skip(process.env.E2E_REAL_AI === "true", "Real AI smoke is covered by the E2E_REAL_AI=true test.")

    await createBasketDirectly(supabaseAdmin, authenticatedUser.storeId, testData)
    let aiRequestBody: Record<string, unknown> = {}

    await page.route("**/ai-lab/api", async (route) => {
      aiRequestBody = route.request().postDataJSON() as Record<string, unknown>
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          copy: mockedCopy,
          heroImageUrl: transparentPngDataUrl,
          heroImagePrompt:
            "Create a 16:9 Indian supermarket daily-staples hero with atta, rice, dal and oil. No cosmetics, jewellery, electronics or fashion.",
          palette: mockedCopy.palette,
          tier: "standard",
          imageLimitReached: false,
        }),
      })
    })

    await page.addInitScript(() => {
      window.localStorage.setItem(
        "alphenta_demo_billing_entitlements_v1",
        JSON.stringify({ plan: "pro", clean_exports_used: 0, watermarked_exports_used: 0 })
      )
    })

    await page.goto("/ai-lab")
    await page.getByRole("button", { name: testData.basketTitle }).click()
    await page.getByTestId("ai-lab-prompt").fill(testData.aiPrompt)
    await page.getByTestId("ai-lab-image-toggle").check()
    await page.getByTestId("generate-ai-hero").click()

    await expect(page.getByTestId("ai-lab-generated-hero-preview")).toBeVisible()
    await expect(page.getByTestId("ai-lab-preview-checklist")).toContainText("Correct supermarket category")
    await page.getByTestId("use-ai-image").click()

    expect(aiRequestBody.promptHint).toBe(testData.aiPrompt)
    expect(JSON.stringify(aiRequestBody)).toContain(testData.products[0].name)
    expect(JSON.stringify(aiRequestBody)).toContain(testData.products[1].name)
  })

  test("records usage logs for real AI generation when E2E_REAL_AI=true", async ({
    page,
    supabaseAdmin,
    testData,
    authenticatedUser,
  }) => {
    test.skip(process.env.E2E_REAL_AI !== "true", "Real AI provider smoke is opt-in with E2E_REAL_AI=true.")

    await createBasketDirectly(supabaseAdmin, authenticatedUser.storeId, testData)
    await page.addInitScript(() => {
      window.localStorage.setItem(
        "alphenta_demo_billing_entitlements_v1",
        JSON.stringify({ plan: "pro", clean_exports_used: 0, watermarked_exports_used: 0 })
      )
    })

    await page.goto("/ai-lab")
    await page.getByRole("button", { name: testData.basketTitle }).click()
    await page.getByTestId("ai-lab-prompt").fill(testData.aiPrompt)
    await page.getByTestId("generate-ai-hero").click()
    await expect(page.getByTestId("ai-lab-generated-hero-preview")).toBeVisible({ timeout: 90_000 })

    const usage = await readUsageLogs(supabaseAdmin, authenticatedUser.storeId, "ai_lab_generate")
    expect(usage.length).toBeGreaterThan(0)
    expect(JSON.stringify(usage[0].metadata)).toContain("standard")
  })
})
