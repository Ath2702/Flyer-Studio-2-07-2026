import { readFileSync } from "node:fs"
import { join } from "node:path"

import { beforeEach, describe, expect, it } from "vitest"

import { useEditorStore } from "@/lib/editor-store"
import { exportFilename, fontClassFor, localizeUnit, pickLang, resolveCopy } from "@/lib/i18n"
import { sampleProducts } from "@/lib/sample-data"
import { sampleTemplates } from "@/lib/sample-templates"
import { getStoreProfile, saveStoreProfile } from "@/lib/store-profile"

const DEVANAGARI_DIGITS = /[०-९]/

function freshZones() {
  return JSON.parse(JSON.stringify(sampleTemplates[0].defaultZones))
}

function source(...segments: string[]) {
  return readFileSync(join(process.cwd(), ...segments), "utf8")
}

describe("bilingual flyer support", () => {
  beforeEach(() => {
    localStorage.clear()
    useEditorStore.getState().init("bilingual-flyer", freshZones())
  })

  it("resolves Marathi flyer copy with English fallback and Western numerals", () => {
    expect(pickLang("Fresh Tomato", "ताजे टमाटर", "mr")).toBe("ताजे टमाटर")
    expect(pickLang("Fresh Tomato", undefined, "mr")).toBe("Fresh Tomato")
    expect(localizeUnit("1 kg", "mr")).toBe("1 किलो")
    expect(localizeUnit("750 ml", "mr")).toBe("750 मिली")
    expect(localizeUnit("1 L", "mr")).toBe("1 लिटर")
    expect(localizeUnit("30 pcs", "mr")).toBe("30 नग")
    expect(localizeUnit("१ kg", "mr")).toBe("1 किलो")

    const template = {
      defaultCopy: {
        en: {
          "hero.headline": "HYPER DEAL DROP",
          "hero.subheadline": "Super saver offers",
          "hero.offerDate": "This week only",
          "footer.contactLabel": "Contact Us",
          "footer.termsText": "Offers valid while stocks last.",
        },
        mr: {
          "hero.headline": "हायपर डील ड्रॉप",
          "hero.subheadline": "सुपर सेव्हर ऑफर्स",
          "hero.offerDate": "स्टॉक मर्यादित",
          "footer.contactLabel": "संपर्क करा",
          "footer.termsText": "ऑफर्स स्टॉक संपेपर्यंत वैध आहेत.",
        },
      },
    }

    expect(resolveCopy(template, undefined, "mr", "hero.headline")).toBe("हायपर डील ड्रॉप")
    expect(resolveCopy(template, { "mr:hero.headline": "मराठी ओव्हरराइड" }, "mr", "hero.headline")).toBe("मराठी ओव्हरराइड")
    expect(resolveCopy(template, undefined, "mr", "footer.contactLabel")).toBe("संपर्क करा")
    expect(fontClassFor("mr")).toContain("--font-devanagari")
    expect(fontClassFor("en")).toContain("--font-geist-sans")
    expect(exportFilename("Hyper Deal Drop", "mr", "png")).toBe("hyper-deal-drop-mr.png")
  })

  it("ships Marathi sample product names and keeps all numerals Western", () => {
    expect(sampleProducts).toHaveLength(20)

    for (const product of sampleProducts) {
      expect(product.name_mr, product.name).toBeTruthy()
      expect(product.unit_mr, product.name).toBeTruthy()
      expect(product.name_mr).not.toMatch(DEVANAGARI_DIGITS)
      expect(product.unit_mr).not.toMatch(DEVANAGARI_DIGITS)
    }

    expect(sampleProducts.find((product) => product.name === "Amul Butter")?.name_mr).toBe("Amul बटर")
    expect(sampleProducts.find((product) => product.name === "Eggs Tray (30)")?.unit_mr).toBe("30 नग")
  })

  it("ships bilingual client templates first and keeps existing seed copy metadata", () => {
    expect(sampleTemplates).toHaveLength(34)

    // Templates 0-21 are bilingual client templates; 22+ are English-only Pollinations seeds.
    for (const template of sampleTemplates.slice(0, 22)) {
      expect(template.supportedLanguages).toEqual(["en", "mr"])
      expect(template.defaultCopy.mr).toBeDefined()
      expect(template.defaultCopy.en["hero.headline"]).toBe(template.title)
      expect(template.defaultCopy.en["hero.subheadline"]).toBe(template.subtitle)
      expect(template.defaultCopy.en["footer.contactLabel"]).toBe("Contact Us")
      expect(template.defaultCopy.en["footer.termsText"]).toBeTruthy()
      expect(template.defaultZones.language).toBe("en")
      expect(template.defaultZones.copyOverrides).toEqual({})
    }

    for (const template of sampleTemplates.slice(22)) {
      expect(template.supportedLanguages).toEqual(["en"])
      expect(template.defaultCopy.en["hero.headline"]).toBe(template.title)
      expect(template.defaultCopy.en["hero.subheadline"]).toBe(template.subtitle)
      expect(template.defaultCopy.en["footer.contactLabel"]).toBe("Contact Us")
      expect(template.defaultCopy.en["footer.termsText"]).toBeTruthy()
      expect(template.defaultZones.language).toBe("en")
      expect(template.defaultZones.copyOverrides).toEqual({})
    }
  })

  it("persists the active flyer language and language-scoped copy overrides on save", () => {
    const savedProfile = saveStoreProfile({
      name: "City Fresh Mart",
      name_mr: "सिटी फ्रेश मार्ट",
      address: "MG Road",
      address_mr: "एमजी रोड",
      default_language: "mr",
    })

    expect(savedProfile.default_language).toBe("mr")
    expect(getStoreProfile().name_mr).toBe("सिटी फ्रेश मार्ट")

    const store = useEditorStore.getState()
    store.setLanguage("mr")
    store.updateZones((zones) => ({
      ...zones,
      copyOverrides: {
        ...zones.copyOverrides,
        "mr:hero.headline": "मराठी हेडलाईन",
      },
    }))
    store.save()

    const persisted = JSON.parse(localStorage.getItem("shelfsnap_flyer_zones_v1:bilingual-flyer") ?? "{}")
    expect(useEditorStore.getState().currentLanguage).toBe("mr")
    expect(persisted.language).toBe("mr")
    expect(persisted.copyOverrides["mr:hero.headline"]).toBe("मराठी हेडलाईन")
  })

  it("wires the bilingual UI, import, generator, library, and export surfaces", () => {
    expect(source("components", "editor", "TopEditorBar.tsx")).toContain("LanguageSwitcher")
    expect(source("components", "editor", "panels", "TextEditor.tsx")).toContain("copyOverrides")
    expect(source("components", "editor", "CanvasPreview.tsx")).toContain('lang={lang}')
    expect(source("app", "(app)", "store", "page.tsx")).toContain("name_mr")
    expect(source("components", "inventory", "CsvImporter.tsx")).toContain("Marathi Name")
    expect(source("app", "api", "pos", "v1", "products", "route.ts")).toContain("unit_mr")
    expect(source("app", "api", "generate-template", "route.ts")).toContain("targetLanguages")
    expect(source("components", "templates-browser", "TemplateCard.tsx")).toContain("language_label")
    expect(source("lib", "local-store.ts")).toContain("name_mr")
    expect(source("lib", "render.ts")).toContain("document.fonts.ready")
  })
})
