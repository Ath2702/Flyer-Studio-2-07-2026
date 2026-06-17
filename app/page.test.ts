import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

describe("root page", () => {
  it("renders the branded landing entry points", () => {
    const source = readFileSync(
      join(process.cwd(), "app", "page.tsx"),
      "utf8"
    )

    expect(source).toContain("FLYER")
    expect(source).toContain("icon.src")
    expect(source).toContain('href="/login"')
    expect(source).toContain('/templates')
    expect(source).not.toContain("Get started by editing")
  })
})
