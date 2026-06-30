import { describe, expect, it, vi } from "vitest"

import { readHeroPixels } from "@/lib/palette/hero-pixels"

describe("readHeroPixels", () => {
  it("sets crossOrigin before assigning src", async () => {
    const order: string[] = []

    class MockImage {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      set crossOrigin(value: string) {
        order.push(`crossOrigin:${value}`)
      }
      set src(value: string) {
        order.push(`src:${value}`)
        queueMicrotask(() => this.onload?.())
      }
    }

    vi.stubGlobal("Image", MockImage)
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      if (tagName === "canvas") {
        return {
          width: 0,
          height: 0,
          getContext: () => ({
            drawImage: vi.fn(),
            getImageData: () => ({ data: new Uint8ClampedArray([1, 2, 3, 255]) }),
          }),
        } as unknown as HTMLElement
      }
      return document.createElement(tagName)
    })

    await readHeroPixels("https://example.test/hero.png", 1)

    expect(order).toEqual(["crossOrigin:anonymous", "src:https://example.test/hero.png"])
  })

  it("rejects with SecurityError when the canvas is tainted", async () => {
    class MockImage {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      set crossOrigin(_value: string) {}
      set src(_value: string) {
        queueMicrotask(() => this.onload?.())
      }
    }

    vi.stubGlobal("Image", MockImage)
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      if (tagName === "canvas") {
        return {
          width: 0,
          height: 0,
          getContext: () => ({
            drawImage: vi.fn(),
            getImageData: () => {
              throw new DOMException("Tainted canvas", "SecurityError")
            },
          }),
        } as unknown as HTMLElement
      }
      return document.createElement(tagName)
    })

    await expect(readHeroPixels("https://example.test/hero.png", 1)).rejects.toMatchObject({
      name: "SecurityError",
    })
  })
})
