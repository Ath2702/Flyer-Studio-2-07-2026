import { beforeEach, describe, expect, it, vi } from "vitest"

import { deleteLocalImage, getLocalImages, saveLocalImageFromDataUrl } from "@/lib/image-storage"

describe("image-storage", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.spyOn(crypto, "randomUUID").mockReturnValue("image-1")
    vi.spyOn(Date.prototype, "toISOString").mockReturnValue("2026-06-08T12:00:00.000Z")
  })

  it("stores local images as data URLs with source metadata", () => {
    const imageUrl = saveLocalImageFromDataUrl("data:image/png;base64,demo", "Fresh Tomato", "inventory-upload")

    expect(imageUrl).toBe("data:image/png;base64,demo")
    expect(getLocalImages()).toEqual([
      {
        id: "image-1",
        display_name: "Fresh Tomato",
        image_url: "data:image/png;base64,demo",
        created_at: "2026-06-08T12:00:00.000Z",
        source: "inventory-upload",
      },
    ])
  })

  it("deletes images and tolerates corrupt storage", () => {
    saveLocalImageFromDataUrl("data:image/png;base64,demo", "Fresh Tomato")

    deleteLocalImage("image-1")

    expect(getLocalImages()).toEqual([])
    localStorage.setItem("alphenta_local_images_v1", "{bad json")
    expect(getLocalImages()).toEqual([])
  })
})
