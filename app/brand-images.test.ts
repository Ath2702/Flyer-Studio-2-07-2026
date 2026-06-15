import { existsSync, readdirSync, readFileSync } from "node:fs"
import { extname, join, relative } from "node:path"
import { pathToFileURL } from "node:url"

import { describe, expect, it } from "vitest"
import type { Product } from "@/lib/types"

const SEARCH_EXTENSIONS = new Set([".tsx", ".ts", ".md", ".mdx", ".json", ".html", ".css"])
const SKIP_DIRECTORIES = new Set([".git", ".next", ".playwright-cli", ".tmp", "node_modules"])
const PRODUCT_SOURCE_PREFIXES = ["app", "components", "lib", "scripts"]

function source(...segments: string[]) {
  return readFileSync(join(process.cwd(), ...segments), "utf8")
}

function sourceFiles(dir = process.cwd()): string[] {
  const files: string[] = []

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRECTORIES.has(entry.name)) {
        files.push(...sourceFiles(join(dir, entry.name)))
      }
      continue
    }

    if (entry.isFile() && SEARCH_EXTENSIONS.has(extname(entry.name))) {
      files.push(join(dir, entry.name))
    }
  }

  return files
}

describe("brand and sample image demo guardrails", () => {
  it("uses the Flyer Studio brand and keeps the internal package codename", () => {
    const oldBrandTerms = [
      ["Alphenta", "Flyer", "Studio"].join(" "),
      ["Alphenta", "Flyer", "Works"].join(" "),
      ["Flyer", "Works"].join(" "),
      ["flyer", "-", "works"].join(""),
      ["flyer", "works"].join(""),
    ]

    const offenders = sourceFiles().flatMap((file) => {
      const relativePath = relative(process.cwd(), file)
      if (!PRODUCT_SOURCE_PREFIXES.some((prefix) => relativePath === prefix || relativePath.startsWith(`${prefix}\\`) || relativePath.startsWith(`${prefix}/`))) {
        return []
      }

      const text = readFileSync(file, "utf8")
      return oldBrandTerms
        .filter((term) => text.includes(term))
        .map((term) => `${relativePath} contains ${term}`)
    })

    expect(offenders).toEqual([])
    expect(source("lib", "brand.ts")).toContain('name: "Flyer Studio"')
    expect(source("app", "layout.tsx")).toContain("APP_BRAND.name")
    expect(JSON.parse(source("package.json")).name).toBe("shelfsnap")
  })

  it("surfaces the Flyer Studio logo on the required app screens and icons", () => {
    const requiredLogoFiles = [
      ["components", "brand", "FlyerStudioLogo.tsx"],
      ["components", "auth", "AuthShowcase.tsx"],
      ["app", "page.tsx"],
      ["components", "studio", "StudioLayout.tsx"],
      ["components", "editor", "TopEditorBar.tsx"],
    ]

    for (const segments of requiredLogoFiles) {
      const text = source(...segments)
      expect(text).toContain("APP_BRAND.logoSrc")
    }

    expect(existsSync(join(process.cwd(), "public", "logos", "flyer-studio-logo-transparent.png"))).toBe(true)
    expect(existsSync(join(process.cwd(), "public", "logos", "flyer-studio-mark-outline.png"))).toBe(true)
    expect(source("lib", "brand.ts")).toContain("logoMarkSrc")
    expect(source("components", "brand", "FlyerStudioLogo.tsx")).toContain("APP_BRAND.name")
    expect(source("components", "brand", "FlyerStudioLogo.tsx")).toContain("APP_BRAND.logoMarkSrc")
    expect(source("components", "app", "AppNav.tsx")).toContain("<FlyerStudioLogo markOnly")
    expect(source("components", "auth", "AuthShowcase.tsx")).toContain("APP_BRAND.name")
    expect(source("app", "page.tsx")).toContain("APP_BRAND.name")
    expect(existsSync(join(process.cwd(), "app", "icon.png"))).toBe(true)
    expect(existsSync(join(process.cwd(), "app", "apple-icon.png"))).toBe(true)
  })

  it("publishes a PWA manifest using the Flyer Studio brand assets", () => {
    expect(existsSync(join(process.cwd(), "app", "manifest.ts"))).toBe(true)
    const text = source("app", "manifest.ts")

    expect(text).toContain("APP_BRAND.name")
    expect(text).toContain("APP_BRAND.shortName")
    expect(text).toContain("APP_BRAND.logoMarkSrc")
  })

  it("generates stable local product images for every sample product", async () => {
    expect(existsSync(join(process.cwd(), "lib", "sample-images.ts"))).toBe(true)

    const sampleImagesPath = pathToFileURL(join(process.cwd(), "lib", "sample-images.ts")).href
    const sampleDataPath = pathToFileURL(join(process.cwd(), "lib", "sample-data.ts")).href
    const { getProductImageUrl } = await import(/* @vite-ignore */ sampleImagesPath)
    const { sampleProducts } = (await import(/* @vite-ignore */ sampleDataPath)) as { sampleProducts: Product[] }
    const tomato = getProductImageUrl("Fresh Tomato")

    expect(tomato).toContain("data:image/svg+xml;charset=utf-8,")
    expect(decodeURIComponent(tomato)).toContain("<svg")
    expect(getProductImageUrl("Fresh Tomato")).toBe(tomato)
    expect(sampleProducts).toHaveLength(20)
    expect(sampleProducts.every((product) => product.image_source === "sample")).toBe(true)
    expect(sampleProducts.every((product) => product.image_url?.startsWith("data:image/svg+xml;charset=utf-8,"))).toBe(true)
  })

  it("keeps product images lazy, resilient, and swappable from the image area", () => {
    const text = source("components", "flyer-templates", "_shared", "ProductCard.tsx")

    expect(text).toContain("function ProductImage")
    expect(text).toContain('loading="lazy"')
    expect(text).toContain("Click to change image")
    expect(text).toContain("ImageIcon")
    expect(text).toContain('onAction?.(state.productId, "swap")')
  })
})
