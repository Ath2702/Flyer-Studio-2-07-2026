import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

describe("self-serve account approval migration", () => {
  it("keeps new onsite signups approved and unlocks existing pending rows", () => {
    const migrationDir = join(process.cwd(), "supabase", "migrations")
    const sql = readdirSync(migrationDir)
      .filter((file) => file.endsWith(".sql"))
      .map((file) => readFileSync(join(migrationDir, file), "utf8"))
      .join("\n")

    expect(sql).toContain("v_account_status text := 'approved'")
    expect(sql).toContain("where account_status = 'pending_approval'")
    expect(sql).toContain("approved_at = coalesce(approved_at, now())")
  })
})
