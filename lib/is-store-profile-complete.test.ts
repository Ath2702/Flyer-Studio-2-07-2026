import { describe, expect, it } from "vitest"

import { isStoreProfileComplete } from "@/lib/is-store-profile-complete"

describe("isStoreProfileComplete", () => {
  it("requires store name, logo, address, and a real WhatsApp or phone contact", () => {
    expect(isStoreProfileComplete(null)).toBe(false)
    expect(isStoreProfileComplete({ name: "Fresh Mart" })).toBe(false)
    expect(isStoreProfileComplete({ name: "My Store", logo_url: "data:image/png;base64,logo", address: "MG Road", whatsapp_number: "+91 9876543210" })).toBe(false)
    expect(isStoreProfileComplete({ name: "Fresh Mart", logo_url: "data:image/png;base64,logo", address: "MG Road", whatsapp_number: "+91 " })).toBe(false)
    expect(isStoreProfileComplete({ name: "Fresh Mart", logo_url: "data:image/png;base64,logo", address: "MG Road", whatsapp_number: "+91 9876543210" })).toBe(true)
    expect(isStoreProfileComplete({ name: "Fresh Mart", logo_url: "data:image/png;base64,logo", address: "MG Road", phone: "022 123456" })).toBe(true)
  })

  it("accepts store_name and phone_number aliases used by flyer/store payloads", () => {
    expect(
      isStoreProfileComplete({
        store_name: "Alias Mart",
        logo_url: "/logo.png",
        address: "Alias Road",
        phone_number: "9876543210",
      })
    ).toBe(true)
  })
})
