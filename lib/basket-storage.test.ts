import { beforeEach, describe, expect, it } from "vitest"

import { clearShelfsnapLocalState } from "@/lib/basket-storage"

describe("basket local storage cleanup", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("removes current and legacy basket drafts during logout cleanup", () => {
    localStorage.setItem("shelfsnap_recent_basket_v1", JSON.stringify({ id: "basket-1" }))
    localStorage.setItem("flayer:basket-draft:new:local-device", JSON.stringify({ name: "Current draft" }))
    localStorage.setItem("flyer:basket-draft:new:local-device", JSON.stringify({ name: "Legacy draft" }))
    localStorage.setItem("third_party_preference", "keep")

    clearShelfsnapLocalState()

    expect(localStorage.getItem("shelfsnap_recent_basket_v1")).toBeNull()
    expect(localStorage.getItem("flayer:basket-draft:new:local-device")).toBeNull()
    expect(localStorage.getItem("flyer:basket-draft:new:local-device")).toBeNull()
    expect(localStorage.getItem("third_party_preference")).toBe("keep")
  })
})
