import { beforeEach, describe, expect, it, vi } from "vitest"

import { addLocalImage, getLocalLibrary, removeLocalImage } from "@/lib/local-store"

const storageKey = "shelfsnap_local_library_v1"

describe("local image library", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.spyOn(crypto, "randomUUID").mockReturnValue("local-image-1")
    vi.spyOn(Date, "now").mockReturnValue(1234)
  })

  it("stores uploaded images as data URLs and dispatches a change event", async () => {
    const listener = vi.fn()
    window.addEventListener("library-changed", listener)

    const image = await addLocalImage(new File(["demo"], "tomato.jpg", { type: "image/jpeg" }))

    expect(image).toMatchObject({
      id: "local-image-1",
      name: "tomato",
      createdAt: 1234,
    })
    expect(image.dataUrl).toMatch(/^data:image\/jpeg;base64,/)
    expect(getLocalLibrary()).toEqual([image])
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it("removes images from localStorage and tolerates corrupt storage", async () => {
    const image = await addLocalImage(new File(["demo"], "milk.png", { type: "image/png" }))

    removeLocalImage(image.id)

    expect(getLocalLibrary()).toEqual([])
    localStorage.setItem(storageKey, "{bad json")
    expect(getLocalLibrary()).toEqual([])
  })
})
