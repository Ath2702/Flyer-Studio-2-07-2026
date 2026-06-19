import { expect, test } from "../helpers/e2e-fixtures"

test.describe("navigation/module smoke", () => {
  test("opens primary modules without blank screens or unexpected console errors", async ({ page, authenticatedUser }) => {
    void authenticatedUser
    const consoleErrors: string[] = []
    page.on("console", (message) => {
      if (message.type() !== "error") return
      const text = message.text()
      if (/^Failed to load resource:/i.test(text)) return
      if (/Hero image failed|Missing local hero image|No working hero image|upstream image response failed|image\.pollinations\.ai|Failed to fetch/i.test(text)) return
      consoleErrors.push(text)
    })
    page.on("pageerror", (error) => consoleErrors.push(error.message))

    const modules = [
      { path: "/ai-lab", heading: /ai lab/i, nav: "nav-ai-lab" },
      { path: "/templates", heading: /^templates$/i, nav: "nav-templates" },
      { path: "/baskets", heading: /product baskets/i, nav: "nav-baskets" },
      { path: "/inventory", heading: /^inventory$/i, nav: "nav-inventory" },
      { path: "/library", heading: /library/i, nav: "nav-library" },
      { path: "/flyers", heading: /flyers|no flyers/i, nav: "nav-flyers" },
      { path: "/store", heading: /store settings/i, nav: "nav-store" },
      { path: "/billing", heading: /pick a plan/i, nav: "nav-billing" },
    ]

    for (const module of modules) {
      await page.goto(module.path)
      await expect(page.getByRole("heading", { name: module.heading }).first()).toBeVisible()
      await expect(page.getByTestId(module.nav)).toBeVisible()
      await expect(page.locator("body")).not.toBeEmpty()
    }

    expect(consoleErrors, consoleErrors.join("\n")).toEqual([])
  })
})
