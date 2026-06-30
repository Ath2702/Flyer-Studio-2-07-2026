import { expect, test } from "../helpers/e2e-fixtures"

// Watermark gating contract (see lib/billing/entitlements.ts):
//   - plan === "starter" → watermark_required_on_preview = TRUE
//   - plan === "growth"  → watermark_required_on_preview = FALSE
//   - plan === "pro"     → watermark_required_on_preview = FALSE
//
// CanvasPreview.tsx additionally short-circuits the preview watermark to
// hidden when access.status === "trial" (active trial gets a clean preview to
// taste the product). This test pins that behavior so a future entitlements
// refactor can't silently drop watermark gating — that would be a direct
// revenue leak.
test.describe("watermark gating by plan", () => {
  test("starter plan shows the watermark; upgrading to pro hides it", async ({
    page,
    supabaseAdmin,
    authenticatedUser,
  }) => {
    // 1. Force the store to the post-trial "starter" plan (free tier).
    //    This is the state where watermark SHOULD render in the canvas preview.
    const setStarter = await supabaseAdmin
      .from("stores")
      .update({
        plan: "starter",
        account_status: "approved",
        // Drain trial credits so the short-circuit for active trial doesn't apply.
        trial_credits_used: 3,
        trial_credits_total: 3,
      })
      .eq("id", authenticatedUser.storeId)
    expect(setStarter.error?.message ?? null).toBeNull()

    // 2. Open a fresh template flyer (template slug bypasses UUID load path,
    //    so the editor mounts CanvasPreview with current entitlement state).
    await page.goto("/studio/weekend-big-deals")

    // Wait for the studio shell to finish hydrating.
    await expect(page.getByTestId("studio-shell")).toBeVisible({ timeout: 30_000 })

    // 3. Assert the diagonal "CREATED WITH FLYER STUDIYO" watermark is rendered.
    //    This is the actual revenue-protecting visual on every starter export.
    const watermark = page.getByTestId("flyer-watermark")
    await expect(watermark, "starter plan must render the watermark in the preview").toBeVisible({
      timeout: 15_000,
    })

    // 4. Upgrade the store to "pro". Reload so entitlements re-fetch.
    const setPro = await supabaseAdmin
      .from("stores")
      .update({ plan: "pro" })
      .eq("id", authenticatedUser.storeId)
    expect(setPro.error?.message ?? null).toBeNull()
    await page.reload()
    await expect(page.getByTestId("studio-shell")).toBeVisible({ timeout: 30_000 })

    // 5. Assert the watermark is no longer present in the DOM.
    //    `toHaveCount(0)` is stronger than `not.toBeVisible` here — it confirms
    //    the FlyerWatermark component returned null, not just CSS-hidden.
    await expect(
      page.getByTestId("flyer-watermark"),
      "pro plan must NOT render the watermark"
    ).toHaveCount(0, { timeout: 15_000 })
  })

  test("growth plan also hides the watermark", async ({
    page,
    supabaseAdmin,
    authenticatedUser,
  }) => {
    const setGrowth = await supabaseAdmin
      .from("stores")
      .update({
        plan: "growth",
        account_status: "approved",
        trial_credits_used: 3,
        trial_credits_total: 3,
      })
      .eq("id", authenticatedUser.storeId)
    expect(setGrowth.error?.message ?? null).toBeNull()

    await page.goto("/studio/weekend-big-deals")
    await expect(page.getByTestId("studio-shell")).toBeVisible({ timeout: 30_000 })

    await expect(
      page.getByTestId("flyer-watermark"),
      "growth plan must NOT render the watermark"
    ).toHaveCount(0, { timeout: 15_000 })
  })
})
