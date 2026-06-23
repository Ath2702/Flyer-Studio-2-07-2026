import { describe, expect, it } from "vitest"

import { createE2EPrefix, makeE2ETestData } from "./test-data"

describe("E2E test data", () => {
  it("uses the required timestamp-based Alphenta prefix", () => {
    expect(createE2EPrefix(12345)).toBe("E2E_ALPHENTA_12345")
  })

  it("generates unique store, user, basket, flyer, and product data from the prefix", () => {
    const data = makeE2ETestData("E2E_ALPHENTA_98765")

    expect(data.email).toContain("e2e.alphenta.98765")
    expect(data.storeName).toBe("E2E_ALPHENTA_98765 Market")
    expect(data.basketTitle).toContain("E2E_ALPHENTA_98765")
    expect(data.flyerTitle).toContain("E2E_ALPHENTA_98765")
    expect(data.products).toHaveLength(4)
    expect(data.products[0]).toMatchObject({
      sale_price: 250,
      regular_price: 310,
      category: "atta-flour",
    })
  })
})
