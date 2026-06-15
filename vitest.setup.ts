import "@testing-library/jest-dom/vitest"
import { createElement } from "react"
import { vi } from "vitest"

vi.mock("next/image", () => ({
  default: ({ priority, unoptimized, fill, ...props }: Record<string, unknown>) => {
    void priority
    void unoptimized
    void fill
    return createElement("img", props)
  },
}))
