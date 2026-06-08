import { beforeEach, describe, expect, it, vi } from "vitest"

import { DEFAULT_PROFILE, getStoreProfile, saveStoreProfile, STORE_PROFILE_KEY } from "@/lib/store-profile"

describe("store profile persistence", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("returns Alphenta defaults when storage is empty or corrupt", () => {
    expect(getStoreProfile()).toEqual(DEFAULT_PROFILE)

    localStorage.setItem(STORE_PROFILE_KEY, "{bad json")

    expect(getStoreProfile()).toEqual(DEFAULT_PROFILE)
  })

  it("merges partial saves, persists them, and dispatches a change event", () => {
    const listener = vi.fn()
    window.addEventListener("store-profile-changed", listener)

    const saved = saveStoreProfile({
      name: "City Fresh Mart",
      address: "MG Road",
      whatsapp_number: "+91 9876543210",
      primary_color: "#123456",
    })

    expect(saved).toMatchObject({
      name: "City Fresh Mart",
      address: "MG Road",
      whatsapp_number: "+91 9876543210",
      primary_color: "#123456",
      accent_color: DEFAULT_PROFILE.accent_color,
    })
    expect(getStoreProfile()).toEqual(saved)
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
