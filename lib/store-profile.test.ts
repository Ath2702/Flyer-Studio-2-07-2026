import { readFileSync } from "node:fs"
import { join } from "node:path"

import { beforeEach, describe, expect, it, vi } from "vitest"

import { DEFAULT_PROFILE, getStoreProfile, saveStoreProfile, STORE_PROFILE_KEY } from "@/lib/store-profile"

function source(...segments: string[]) {
  return readFileSync(join(process.cwd(), ...segments), "utf8")
}

describe("store profile persistence", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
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

  it("falls back to defaults when browser storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage blocked")
    })

    expect(getStoreProfile()).toEqual(DEFAULT_PROFILE)
  })

  it("keeps save results usable when browser storage writes fail", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota exceeded")
    })

    expect(() =>
      saveStoreProfile({
        name: "City Fresh Mart",
        address: "MG Road",
      })
    ).not.toThrow()
  })

  it("keeps the Store page first render independent from browser storage", () => {
    const storePage = source("app", "(app)", "store", "page.tsx")

    expect(storePage).toContain("useState<StoreProfile>(DEFAULT_PROFILE)")
    expect(storePage).toContain("setProfile(getStoreProfile())")
    expect(storePage).not.toContain("useState<StoreProfile>(() => getStoreProfile())")
  })
})
