import { existsSync } from "node:fs"
import path from "node:path"

import { defineConfig, devices } from "@playwright/test"
import dotenv from "dotenv"

const envPath = path.join(process.cwd(), ".env.test")
if (existsSync(envPath)) {
  dotenv.config({ path: envPath, override: true })
}

process.env.NEXT_PUBLIC_AI_LAB_ENABLED ??= "1"

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3010"
const parsedBaseUrl = new URL(BASE_URL)
const port = parsedBaseUrl.port || "3010"

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 90_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  globalSetup: "./tests/helpers/global-setup.ts",
  reporter: [
    ["list"],
    ["json", { outputFile: "test-results/e2e-results.json" }],
    ["html", { outputFolder: "playwright-report", open: "never" }],
  ],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    video: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  outputDir: "test-results",
  webServer: {
    command: process.env.PLAYWRIGHT_WEB_SERVER_COMMAND || `npm run dev -- -p ${port}`,
    url: BASE_URL,
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    {
      name: "chromium",
      testIgnore: /touch-flows\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "mobile",
      testMatch: /touch-flows\.spec\.ts/,
      use: {
        ...devices["iPad (gen 7)"],
        viewport: { width: 768, height: 1024 },
      },
    },
  ],
})
