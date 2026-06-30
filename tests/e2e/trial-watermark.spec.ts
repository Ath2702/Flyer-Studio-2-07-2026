import { expect, test } from "../helpers/e2e-fixtures"

// Trial -> expired -> paid lifecycle contract (Flyer Studiyo business model).
//
// Model (per user, confirmed 2026-06-30):
//   - Day 1-3: ACTIVE TRIAL — full editor access, no watermark on canvas.
//   - Day 4+:  EXPIRED TRIAL — store account_status flips to "locked",
//              the (app) auth gate redirects to the "Access Expired" screen,
//              and /studio/* is not reachable. No watermark involved because
//              the user never sees the editor.
//   - PAID (Growth / Pro): full editor access, no watermark on canvas.
//
// There is intentionally NO "free with watermark" tier — it's trial-or-pay.
// The watermark code path in entitlements.ts (starter plan with
// watermark_required_on_preview = true) is dead-code residue from an earlier
// business model; this test does NOT exercise it.
//
// Pins:
//   1. Active trial can open /studio/* and sees no diagonal watermark.
//   2. Expired trial (account_status="locked") is redirected to the Access
//      Expired screen and CANNOT reach the editor.
//   3. Pro plan can open /studio/* and sees no diagonal watermark.
//
// Requires .env.test pointing at a test Supabase project. Won't run against
// production by design.

const TEMPLATE_URL = "/studio/weekend-big-deals"

test.describe("trial → expired → paid lifecycle", () => {
  test("active trial: full editor access, no watermark", async ({
    page,
    supabaseAdmin,
    authenticatedUser,
  }) => {
    // Set up an active trial: status=approved, plan=starter, trial still has time left.
    const setTrial = await supabaseAdmin
      .from("stores")
      .update({
        account_status: "approved",
        plan: "starter",
        trial_credits_total: 3,
        trial_credits_used: 0,
        trial_started_at: new Date().toISOString(),
        trial_expires_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
        access_locked_at: null,
      })
      .eq("id", authenticatedUser.storeId)
    expect(setTrial.error?.message ?? null).toBeNull()

    await page.goto(TEMPLATE_URL)

    // Editor loaded — user is in /studio/*, not bounced to /billing.
    await expect(page.getByTestId("studio-shell")).toBeVisible({ timeout: 30_000 })
    expect(new URL(page.url()).pathname).toMatch(/^\/studio\//)

    // No watermark for active trial (CanvasPreview short-circuits when
    // access.status === "trial"). This is the "let them taste it" stage.
    await expect(
      page.getByTestId("flyer-watermark"),
      "active trial must NOT render a watermark on the canvas"
    ).toHaveCount(0, { timeout: 15_000 })
  })

  test("expired trial: locked out of /studio entirely", async ({
    page,
    supabaseAdmin,
    authenticatedUser,
  }) => {
    // Trial expired: account_status = "locked", access_locked_at set.
    const setLocked = await supabaseAdmin
      .from("stores")
      .update({
        account_status: "locked",
        plan: "starter",
        trial_credits_total: 3,
        trial_credits_used: 3,
        trial_started_at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
        trial_expires_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        access_locked_at: new Date().toISOString(),
      })
      .eq("id", authenticatedUser.storeId)
    expect(setLocked.error?.message ?? null).toBeNull()

    // Attempt to open the editor. The (app) layout's resolveAccountAccess gate
    // catches the locked status and renders the AccountGateScreen instead.
    await page.goto(TEMPLATE_URL)

    // We should NOT see the studio shell.
    await expect(
      page.getByTestId("studio-shell"),
      "locked accounts must NOT see the editor"
    ).toHaveCount(0, { timeout: 10_000 })

    // We SHOULD see the access-expired screen pointing to billing.
    await expect(
      page.getByRole("heading", { name: /access expired/i }),
      "locked accounts must see the Access Expired gate"
    ).toBeVisible({ timeout: 10_000 })
  })

  test("pro plan: full editor access, no watermark", async ({
    page,
    supabaseAdmin,
    authenticatedUser,
  }) => {
    // Active Pro subscription.
    const setPro = await supabaseAdmin
      .from("stores")
      .update({
        account_status: "approved",
        plan: "pro",
        plan_expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        access_locked_at: null,
      })
      .eq("id", authenticatedUser.storeId)
    expect(setPro.error?.message ?? null).toBeNull()

    await page.goto(TEMPLATE_URL)

    await expect(page.getByTestId("studio-shell")).toBeVisible({ timeout: 30_000 })

    await expect(
      page.getByTestId("flyer-watermark"),
      "pro plan must NOT render a watermark on the canvas"
    ).toHaveCount(0, { timeout: 15_000 })
  })
})
