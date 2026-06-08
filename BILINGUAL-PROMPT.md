# BILINGUAL PROMPT — English + Marathi flyer support

Paste into Codex CLI as one task. **Run AFTER `EDITOR-REBUILD-PROMPT.md` finishes.** Two languages only: `en` and `mr`. No Hindi.

The reference flyers (D Mall — Spice Power, Hyper Deal Drop) show the real rule for Marathi supermarket flyers: **code-mixing is the norm.** Marathi for prose, English for retail/commerce jargon.

---

## 0. PRESERVE — do NOT delete or rebuild

- All files in `app/`, `components/`, `lib/`, `supabase/`, `public/` that already exist
- 12 existing flyer templates (they stay English-only with an `EN` badge until migrated)
- Existing AI Template Generator (Gemini route in `app/api/generate-template/route.ts`) — EXTEND, don't replace
- Zustand editor store from `EDITOR-REBUILD-PROMPT.md` (`lib/editor-store.ts`) — EXTEND with language slice
- Existing `lib/store-profile.ts`, `lib/sample-data.ts`, `lib/sample-templates.ts` — EXTEND with bilingual fields
- All shadcn UI components

Backwards compatibility is non-negotiable. Add new bilingual fields alongside existing string fields. Never remove or rename the existing string fields.

---

## 1. CODE-MIXING RULE — read this twice

Real Marathi supermarket flyers (see Spice Power and Hyper Deal Drop references) mix languages by category. Codex must respect this exactly:

**TRANSLATE to Marathi when `currentLanguage === 'mr'`:**
- Hero headline + subheadline
- Hero offer-date prose (e.g. "This Week Only" → "फक्त या आठवड्यासाठी")
- Product display names (e.g. "Tomato 1kg" → "टमाटर १ किलो" — though numerals stay Arabic: "टमाटर 1 किलो")
- Product unit suffix (kg → किलो, g → ग्रॅम, ml → मिली, l → लिटर, pcs → नग)
- Store name, tagline, address
- "Contact Us" → "संपर्क करा" (footer label) — but the user's reference Hyper Deal Drop keeps "Contact Us" in English; allow per-template override
- Section labels: "Templates" → "टेम्प्लेट्स", "Inventory" → "इन्व्हेंटरी" — but these are sidebar nav, not flyer content (see Section 9)
- Terms text (optional — many flyers keep terms in English)
- Button CTAs inside the flyer ("Visit Today" → "आजच भेट द्या")

**KEEP in English even when `currentLanguage === 'mr'`:**
- `MRP` label
- `SAVE` label (e.g. "SAVE ₹10" stays English; never "बचत ₹10")
- `OFF` label (e.g. "20% OFF" stays English)
- `BUY 1 GET 1 FREE`, `BUY 2 GET 1`, `BOGO`, `FLAT X% OFF`
- Currency symbol `₹` and the price digit string (`₹113`, never `₹११३`)
- Phone numbers — Arabic numerals always (`+91 9890839495`)
- Brand names where the Latin script is the brand's primary script (Amul, Lay's, Coca-Cola, Britannia, Parle-G, Dark Fantasy, Oreo)
- File names, slugs, technical identifiers

**NUMERALS rule:**
- ALL numbers (prices, quantities, percentages, dates) use **Arabic/Western numerals** (0–9), never Devanagari numerals (०–९). This matches every reference flyer we've seen.

**UPPERCASE rule:**
- Do NOT apply `text-transform: uppercase` to any Marathi text. Devanagari has no uppercase form; CSS uppercase breaks rendering. Apply only when `currentLanguage === 'en'`.

---

## 2. CURRENT LANGUAGE STATE

Extend `lib/editor-store.ts` (from EDITOR-REBUILD-PROMPT) with:

```ts
// Append to existing EditorState interface
currentLanguage: "en" | "mr";
setLanguage: (lang: "en" | "mr") => void;
```

Plus a top-level app preference for default language in `lib/store-profile.ts`:

```ts
// Append to StoreProfile interface
default_language: "en" | "mr";
```

Priority when resolving which language to render:
1. Editor's `currentLanguage` (active editing session)
2. Flyer's saved language (`flyer.language` jsonb field, see Section 4)
3. Store profile's `default_language`
4. `'en'` fallback

A `LanguageSwitcher` component (see Section 7) toggles editor state.

---

## 3. BILINGUAL FIELD SHAPE — backwards-compat shim

Existing schema uses plain `string` fields (`product.name`, `template.title`). To avoid breaking ~30 files, add OPTIONAL Marathi siblings rather than restructuring:

**Products** (`lib/types.ts`):
```ts
export interface Product {
  id: string;
  name: string;                  // existing — always English (or canonical)
  name_mr?: string;              // NEW optional
  unit?: string | null;          // existing — e.g. "1 kg"
  unit_mr?: string | null;       // NEW optional — e.g. "१ किलो" or "1 किलो"
  category?: string;
  category_mr?: string;
  // ... rest unchanged
}
```

**Templates** (`lib/sample-templates.ts`):
```ts
export interface TemplateRow {
  slug: string;
  name: string;                  // existing English name
  name_mr?: string;              // NEW
  description: string;
  description_mr?: string;       // NEW
  defaultCopy: {                 // NEW — what populates the flyer
    en: TemplateCopyBlock;
    mr?: TemplateCopyBlock;      // missing = template is English-only
  };
  supportedLanguages: ("en" | "mr")[];
  // ... existing fields preserved
}

export interface TemplateCopyBlock {
  "hero.headline": string;
  "hero.subheadline": string;
  "hero.offerDate": string;
  "hero.ctaLabel"?: string;
  "footer.contactLabel": string;
  "footer.termsText": string;
  "cta.visitToday"?: string;
}
```

**Store profile** (`lib/store-profile.ts`):
```ts
export interface StoreProfile {
  // existing fields ...
  name: string;
  name_mr?: string;                   // NEW
  tagline?: string;
  tagline_mr?: string;                // NEW
  address: string;
  address_mr?: string;                // NEW
  default_language: "en" | "mr";      // NEW, default "en"
}
```

**Resolver helper** — `lib/i18n.ts` (CREATE):

```ts
"use client";
import { useEditorStore } from "./editor-store";

export type Lang = "en" | "mr";

/** Pick the right field, gracefully falling back to English. */
export function pickLang<T>(
  value: T | undefined,
  marathiValue: T | undefined | null,
  lang: Lang
): T | undefined {
  if (lang === "mr" && marathiValue) return marathiValue;
  return value;
}

/** Hook returning the current effective language. */
export function useLang(): Lang {
  return useEditorStore((s) => s.currentLanguage);
}

/** Format a unit suffix in the active language. */
const UNIT_MR: Record<string, string> = {
  kg: "किलो",
  g: "ग्रॅम",
  ml: "मिली",
  l: "लिटर",
  litre: "लिटर",
  litres: "लिटर",
  pack: "पॅक",
  pcs: "नग",
  piece: "नग",
  dozen: "डझन",
  bottle: "बाटली",
  box: "बॉक्स",
};
export function localizeUnit(unit: string | null | undefined, lang: Lang): string {
  if (!unit) return "";
  if (lang === "en") return unit;
  // Replace each English unit token with Marathi, keeping numerals
  return unit.replace(/\b([a-zA-Z]+)\b/g, (m) => UNIT_MR[m.toLowerCase()] ?? m);
}

/** Resolve a template copy block for the current language with EN fallback. */
export function resolveCopy(
  template: { defaultCopy: { en: any; mr?: any } } | null | undefined,
  override: Record<string, string> | undefined,
  lang: Lang,
  key: string
): string {
  if (override && override[`${lang}:${key}`]) return override[`${lang}:${key}`];
  const block = template?.defaultCopy?.[lang] ?? template?.defaultCopy?.en;
  return block?.[key] ?? "";
}
```

**Existing code keeps working** because all new fields are optional. New code uses `pickLang(product.name, product.name_mr, lang)` to opt into bilingual rendering.

---

## 4. PER-FLYER LANGUAGE STATE

Extend the flyer state (in `FlyerZones` from EDITOR-REBUILD-PROMPT.md) with:

```ts
export interface FlyerZones {
  // ... existing fields
  language: "en" | "mr";                          // active language for this flyer
  copyOverrides: Record<string, string>;          // keys like "en:hero.headline" or "mr:footer.termsText"
}
```

When user toggles `LanguageSwitcher`, ONLY update `editorStore.currentLanguage` (live preview). When user clicks Save, persist `language` and `copyOverrides` to the flyer row.

When `TextEditor` (right panel from EDITOR-REBUILD-PROMPT) saves an edit, the key written is `${currentLanguage}:${regionKey}`. So editing the headline in English mode does NOT overwrite the Marathi version, and vice versa.

---

## 5. MARATHI COPY BANK — `lib/marathi-copy-bank.ts` (CREATE)

A keyed map of curated Marathi phrases, reviewed for natural tone. Both the AI generator and manual template authoring use these as seeds.

```ts
export const MARATHI_COPY_BANK = {
  monsoon: {
    "hero.headline": "पावसाळी महासवलत",
    "hero.subheadline": "पावसाळ्यातील खास किराणा ऑफर्स",
    "hero.offerDate": "फक्त या आठवड्यासाठी",
  },
  cricket: {
    "hero.headline": "सामन्यासाठी खास तयारी",
    "hero.subheadline": "मॅच डे साठी विशेष ऑफर्स",
    "hero.offerDate": "लिमिटेड टाइम ऑफर",
  },
  weekend: {
    "hero.headline": "विकेंड स्पेशल ऑफर्स",
    "hero.subheadline": "या विकेंडला करा जास्त बचत",
    "hero.offerDate": "फक्त या विकेंडसाठी",
  },
  combo: {
    "hero.headline": "कॉम्बो ऑफर",
    "hero.subheadline": "जास्त खरेदी, जास्त बचत",
    "hero.offerDate": "लिमिटेड टाइम ऑफर",
  },
  school: {
    "hero.headline": "बॅक टू स्कूल ऑफर",
    "hero.subheadline": "स्टेशनरी, बाटल्या आणि बॅगवर बचत",
    "hero.offerDate": "फक्त या आठवड्यासाठी",
  },
  festival: {
    "hero.headline": "सणासुदीची महासवलत",
    "hero.subheadline": "सणासाठी खास बचतीची संधी",
    "hero.offerDate": "लिमिटेड टाइम ऑफर",
  },
  spice: {
    "hero.headline": "मसाले ऑफर",
    "hero.subheadline": "खऱ्या चवीची हमी",
    "hero.offerDate": "लिमिटेड टाइम ऑफर",
  },
  hyperDeal: {
    "hero.headline": "हायपर डील ड्रॉप",
    "hero.subheadline": "सुपर सेव्हर ऑफर्स",
    "hero.offerDate": "स्टॉक मर्यादित",
  },
} as const;

export const MARATHI_CTA = {
  "cta.contact": "संपर्क करा",
  "cta.visitToday": "आजच भेट द्या",
  "cta.shopNow": "आत्ता खरेदी करा",
  "footer.contactLabel": "संपर्क करा",
  "footer.termsText": "ऑफर्स ठरलेल्या कालावधीत वैध आहेत. किंमती सूचनेविना बदलू शकतात. मर्यादित प्रमाणात उपलब्ध. स्टॉक संपेपर्यंत.",
} as const;

export type ThemeKey = keyof typeof MARATHI_COPY_BANK;
```

---

## 6. PRODUCT NAMES — auto-translate sample data via Gemini

When `EDITOR-REBUILD-PROMPT.md` is complete, we have 20 sample products in `lib/sample-data.ts`. Add Marathi names to all 20 using a one-time build script:

`scripts/translate-products.ts` (CREATE):
- Reads `sampleProducts`
- For each product without `name_mr`, calls Gemini with prompt:
  > "Translate this Indian grocery product name into natural Marathi for a supermarket flyer. Keep brand names in English (Amul, Lay's, Britannia, etc.). Use Arabic numerals for quantities. Keep it short and promotional. Product: {name}"
- Writes the result back into `sample-data.ts` as `name_mr` + `unit_mr`

Manual fallback values for the 20 sample products:

```ts
// Reference for Codex — apply these directly without calling Gemini for the seed set
{ name: "Fresh Tomato",   name_mr: "ताजे टमाटर",        unit_mr: "1 किलो" }
{ name: "Onion",          name_mr: "कांदा",              unit_mr: "1 किलो" }
{ name: "Potato",         name_mr: "बटाटा",              unit_mr: "1 किलो" }
{ name: "Amul Butter",    name_mr: "Amul बटर",           unit_mr: "500 ग्रॅम" }
{ name: "Amul Gold Milk", name_mr: "Amul गोल्ड दूध",     unit_mr: "1 लिटर" }
{ name: "Paneer 200g",    name_mr: "पनीर",               unit_mr: "200 ग्रॅम" }
{ name: "Basmati Rice",   name_mr: "बासमती तांदूळ",     unit_mr: "5 किलो" }
{ name: "Atta 5kg",       name_mr: "गव्हाचे पीठ",        unit_mr: "5 किलो" }
{ name: "Sunflower Oil",  name_mr: "सूर्यफूल तेल",       unit_mr: "1 लिटर" }
{ name: "Maggi Noodles",  name_mr: "Maggi नूडल्स",      unit_mr: "पॅक" }
{ name: "Lay's Classic",  name_mr: "Lay's क्लासिक",     unit_mr: "पॅक" }
{ name: "Coca-Cola",      name_mr: "Coca-Cola",         unit_mr: "750 मिली" }
{ name: "Surf Excel",     name_mr: "Surf Excel",        unit_mr: "1 किलो" }
{ name: "Harpic 1L",      name_mr: "Harpic",            unit_mr: "1 लिटर" }
{ name: "Colgate 200g",   name_mr: "Colgate",           unit_mr: "200 ग्रॅम" }
{ name: "Eggs Tray (30)", name_mr: "अंडी ट्रे",         unit_mr: "30 नग" }
{ name: "Banana",         name_mr: "केळी",               unit_mr: "1 डझन" }
{ name: "Apple",          name_mr: "सफरचंद",            unit_mr: "1 किलो" }
{ name: "Watermelon",     name_mr: "कलिंगड",            unit_mr: "1 किलो" }
{ name: "Salmon Fillet",  name_mr: "सॅल्मन फिश",        unit_mr: "500 ग्रॅम" }
```

---

## 7. LANGUAGE SWITCHER — `components/editor/LanguageSwitcher.tsx` (CREATE)

Tiny segmented control. Placement: in `TopEditorBar` (between flyer title and Save button) AND inside `TextEditor` right panel (top of panel).

```tsx
"use client";
import { useEditorStore } from "@/lib/editor-store";

export function LanguageSwitcher() {
  const lang = useEditorStore((s) => s.currentLanguage);
  const setLang = useEditorStore((s) => s.setLanguage);
  return (
    <div className="inline-flex rounded-lg bg-secondary p-1">
      {(["en", "mr"] as const).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          className={`px-3 py-1 rounded-md text-sm font-medium transition ${
            lang === l
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {l === "en" ? "English" : "मराठी"}
        </button>
      ))}
    </div>
  );
}
```

Toggling MUST NOT reset flyer data. Only the rendering layer changes.

---

## 8. FONTS — lazy-load Devanagari only when needed

Update `app/layout.tsx` to use `next/font/google` for Geist (already there for English). For Marathi, register Noto Sans Devanagari but load it on-demand:

```tsx
// app/layout.tsx
import { Geist } from "next/font/google";
import { Noto_Sans_Devanagari } from "next/font/google";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

const noto = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  variable: "--font-devanagari",
  preload: false,                 // lazy — don't ship to EN-only users
  display: "swap",
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${noto.variable}`}>
      <body>{children}</body>
    </html>
  );
}
```

Apply the font conditionally in `lib/i18n.ts`:

```ts
export function fontClassFor(lang: Lang): string {
  return lang === "mr"
    ? "font-[var(--font-devanagari)] [&_*]:font-[var(--font-devanagari)]"
    : "font-[var(--font-sans)]";
}
```

In every flyer template root, wrap with the conditional font class:

```tsx
<div className={fontClassFor(language)}>...</div>
```

Marathi-specific rendering rules in CSS — add to `app/globals.css`:

```css
[lang="mr"] {
  line-height: 1.35;
  letter-spacing: 0;
}
[lang="mr"] .force-uppercase {  /* utility we use for big English hero text */
  text-transform: none !important;
}
```

Set `lang="mr"` on flyer template root when `language === "mr"`.

---

## 9. UI CHROME (sidebar / nav / buttons) — stays in English for now

The supermarket OWNER uses the app. The flyer's AUDIENCE sees the Marathi output. So app chrome (left sidebar nav, button labels in the studio, dialogs) stays English. Only flyer-rendered content respects `currentLanguage`.

If the owner wants Marathi app chrome later, that's a v2 feature — out of scope.

---

## 10. EXTEND THE EXISTING GEMINI GENERATOR

`app/api/generate-template/route.ts` (already exists from FEATURE-PARITY-PROMPT.md). Modify the request body and prompt:

```ts
interface GenerateRequest {
  theme: string;
  productSlots?: number;
  targetLanguages?: ("en" | "mr")[];   // NEW, default ["en"]
}
```

When `targetLanguages` includes `"mr"`, expand the Gemini prompt:

```
Generate a JSON blueprint for a supermarket flyer themed around: "${theme}".
Output an object matching this shape:

{
  name: string,
  name_mr: string,
  slug: string,
  description: string,
  description_mr: string,
  category: "festival" | "weekend-offer" | "combo-offer" | "limited-time" | "trending" | "best-picks" | "new",
  tags: string[],
  primary_color: string,        // hex
  accent_color: string,         // hex
  hero_image_prompt: string,
  badges: ("hot"|"trending"|"new")[],
  defaultCopy: {
    en: {
      "hero.headline": string,             // ALL CAPS
      "hero.subheadline": string,
      "hero.offerDate": string,
      "footer.contactLabel": "Contact Us",
      "footer.termsText": string,
    },
    mr: {
      "hero.headline": string,             // natural Marathi, NOT uppercase
      "hero.subheadline": string,
      "hero.offerDate": string,
      "footer.contactLabel": "संपर्क करा",
      "footer.termsText": string,
    }
  }
}

Rules for Marathi copy:
- Natural, simple, promotional Marathi
- Do NOT use uppercase (Devanagari has no uppercase form)
- Keep commerce jargon in English: MRP, SAVE, OFF, BUY 1 GET 1 FREE
- Use Arabic numerals for prices and quantities
- Avoid awkward literal translation
- Avoid heavy Hindi vocabulary; prefer Marathi-native words
- Keep brand names (Amul, Lay's, Britannia, Parle-G) in Latin script
```

---

## 11. CSV IMPORT — optional `name_mr` column

Update `components/inventory/CsvImporter.tsx` column mapper. Add an OPTIONAL target field "Marathi Name". If the CSV has a column whose header matches `name_mr` / `marathi name` / `मराठी नाव` / `मराठी`, auto-map it. If missing, the product is English-only — perfectly fine.

POS API `/api/pos/v1/products`: accept optional `name_mr` and `unit_mr` per product in the body. Validate as optional strings.

---

## 12. EXPORT WITH MARATHI

`lib/render.ts` already uses `html-to-image` with `pixelRatio: 3`. For Marathi exports:

1. Before capture, await the Devanagari font: `await document.fonts.ready;`
2. Capture as normal.
3. Filename suffix includes language: `{title}-mr.png` / `{title}-en.png`. Build it in `whatsapp.ts` and the download handler.

The yellow editor callout, selection outlines, action icons — all hidden during capture as already specified.

---

## 13. TEMPLATE BROWSER — language badge

In `components/templates-browser/TemplateCard.tsx`, add a small badge below the title (next to category): `EN` if `supportedLanguages` is `["en"]`, `EN · MR` if both, `MR` only if Marathi-only (rare).

Filter chip strip: add a "Language ▾" dropdown with options All / English / Marathi. Filters the grid.

---

## 14. MIGRATION — existing 12 templates

Mark all 12 existing templates' `supportedLanguages` as `["en"]` only. Their card shows the `EN` badge. They render fine — `pickLang` falls back to English when `name_mr` is absent.

When the owner uses the AI generator with `targetLanguages: ["en","mr"]`, new templates are bilingual. Over time, the library naturally fills up with bilingual templates.

Owner can also manually add Marathi to an old template via `TextEditor` — typing in Marathi mode writes to `copyOverrides["mr:hero.headline"]` etc. without touching the English version.

---

## 15. STORE PROFILE PAGE

`app/(app)/store/page.tsx`: under each existing field that supports Marathi (`name`, `tagline`, `address`), add a second input labeled "Marathi version (optional)" mapped to `name_mr` / `tagline_mr` / `address_mr`. Empty = uses English in Marathi mode (fallback).

---

## 16. ACCEPTANCE CRITERIA — Codex must verify all

1. Visit `/store` → see Marathi-version field below each translatable field. Filling Marathi values saves them; English-only fields keep working.
2. Open `/studio/[id]` → see `LanguageSwitcher` in top bar showing English / मराठी. Default English.
3. Click मराठी → flyer canvas re-renders: headline, subheadline, store name, address, product names, units all switch to Marathi. `MRP`, `SAVE`, `OFF`, `BUY 1 GET 1 FREE`, `₹`, prices, phone number stay in English/Arabic numerals.
4. Open `TextEditor` while in Marathi mode → editing the headline writes to `copyOverrides["mr:hero.headline"]`. Switch back to English → English headline is unchanged.
5. Open `/library` → upload an image, name it. Click into the image, see optional "Marathi name" field. Filling it makes the image labeled in Marathi when used in a Marathi flyer.
6. CSV import: a CSV with columns `name` + `name_mr` populates both. A CSV with only `name` works fine; missing Marathi gracefully falls back.
7. Generate a new AI template with theme "हायपर डील ड्रॉप" and `targetLanguages: ["en","mr"]` → returns a template with proper EN + MR `defaultCopy` and the `MR` badge appears on its card.
8. Existing 12 templates still render correctly. Their cards show only the `EN` badge.
9. Export a Marathi flyer → filename is `{slug}-mr.png`. Devanagari renders crisply at pixelRatio 3 with no missing characters or cropped matras.
10. No `text-transform: uppercase` is applied to any element with `lang="mr"` (use the CSS rule in Section 8).
11. `npm run build` succeeds with zero errors. `npm test` passes. Existing tests still pass.
12. Bundle size: Devanagari font only loads when the user enters Marathi mode (verify Network tab — `noto-sans-devanagari-*.woff2` should NOT appear until first switch to MR).

---

## 17. PROCESS

- Read each file before editing.
- Six commits, in order:
  1. `feat(i18n): add lang types, resolver helper, marathi copy bank`
  2. `feat(i18n): extend store profile, sample-data, templates with marathi fields`
  3. `feat(i18n): language switcher + editor store language slice`
  4. `feat(i18n): marathi font loading + lang-scoped CSS rules`
  5. `feat(i18n): bilingual gemini generator + csv name_mr + template badges`
  6. `feat(i18n): flyer render uses lang-aware copy, exports name with -en/-mr suffix`
- After each commit, report one-line summary.
- Do not touch app chrome / sidebar nav / dialog labels — those stay English in this pass.

Ship it.
