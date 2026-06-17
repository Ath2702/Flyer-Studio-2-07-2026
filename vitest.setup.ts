import "@testing-library/jest-dom/vitest"
import { createElement } from "react"
import { vi } from "vitest"

// AI Lab is flag-gated (lib/feature-flags.ts). The suite runs with it ENABLED so
// existing AI Lab tests keep their behavior; the dedicated feature-flag tests
// stub the env per-test to verify the hidden / "coming soon" state.
process.env.NEXT_PUBLIC_AI_LAB_ENABLED = "1"

vi.mock("next/image", () => ({
  default: ({ priority, unoptimized, fill, ...props }: Record<string, unknown>) => {
    void priority
    void unoptimized
    void fill
    return createElement("img", props)
  },
}))
