import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { sampleProducts } from "@/lib/sample-data"

const MANUAL_TRANSLATIONS: Record<string, { name_mr: string; unit_mr: string }> = {
  "Fresh Tomato": { name_mr: "ताजे टमाटर", unit_mr: "1 किलो" },
  Onion: { name_mr: "कांदा", unit_mr: "1 किलो" },
  Potato: { name_mr: "बटाटा", unit_mr: "1 किलो" },
  "Amul Butter": { name_mr: "Amul बटर", unit_mr: "500 ग्रॅम" },
  "Amul Gold Milk": { name_mr: "Amul गोल्ड दूध", unit_mr: "1 लिटर" },
  "Paneer 200g": { name_mr: "पनीर", unit_mr: "200 ग्रॅम" },
  "Basmati Rice": { name_mr: "बासमती तांदूळ", unit_mr: "5 किलो" },
  "Atta 5kg": { name_mr: "गव्हाचे पीठ", unit_mr: "5 किलो" },
  "Sunflower Oil": { name_mr: "सूर्यफूल तेल", unit_mr: "1 लिटर" },
  "Maggi Noodles": { name_mr: "Maggi नूडल्स", unit_mr: "पॅक" },
  "Lay's Classic": { name_mr: "Lay's क्लासिक", unit_mr: "पॅक" },
  "Coca-Cola": { name_mr: "Coca-Cola", unit_mr: "750 मिली" },
  "Surf Excel": { name_mr: "Surf Excel", unit_mr: "1 किलो" },
  "Harpic 1L": { name_mr: "Harpic", unit_mr: "1 लिटर" },
  "Colgate 200g": { name_mr: "Colgate", unit_mr: "200 ग्रॅम" },
  "Eggs Tray (30)": { name_mr: "अंडी ट्रे", unit_mr: "30 नग" },
  Banana: { name_mr: "केळी", unit_mr: "1 डझन" },
  Apple: { name_mr: "सफरचंद", unit_mr: "1 किलो" },
  Watermelon: { name_mr: "कलिंगड", unit_mr: "1 किलो" },
  "Salmon Fillet": { name_mr: "सॅल्मन फिश", unit_mr: "500 ग्रॅम" },
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

async function translateWithGemini(productName: string) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return null

  const prompt = `Translate this Indian grocery product name into natural Marathi for a supermarket flyer. Keep brand names in English (Amul, Lay's, Britannia, etc.). Use Arabic numerals for quantities. Keep it short and promotional. Product: ${productName}`
  // gemini-1.5-flash was retired by Google; reuse the shared GEMINI_TEXT_MODEL env (see lib/ai-lab/gemini-client.ts).
  const textModel = process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash"
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${textModel}:generateContent?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2 },
    }),
  })

  if (!response.ok) throw new Error(`Gemini failed for ${productName}: ${await response.text()}`)
  const data = await response.json()
  return String(data.candidates?.[0]?.content?.parts?.[0]?.text ?? "").trim() || null
}

async function main() {
  const missing = sampleProducts.filter((product) => !product.name_mr || !product.unit_mr)
  if (!missing.length) {
    console.log("All sample products already include name_mr and unit_mr.")
    return
  }

  let source = readFileSync(join(process.cwd(), "lib", "sample-data.ts"), "utf8")

  for (const product of missing) {
    const manual = MANUAL_TRANSLATIONS[product.name]
    const nameMr = manual?.name_mr ?? (await translateWithGemini(product.name))
    const unitMr = manual?.unit_mr ?? product.unit ?? ""
    if (!nameMr) {
      console.warn(`Skipped ${product.name}: no manual translation and GEMINI_API_KEY is not configured.`)
      continue
    }

    const productPattern = new RegExp(`(name: "${escapeRegExp(product.name)}",\\s*)(name_mr: "[^"]*",\\s*)?`)
    source = source.replace(productPattern, `$1name_mr: "${nameMr}", `)
    const unitPattern = new RegExp(`(name: "${escapeRegExp(product.name)}",[\\s\\S]*?unit: "${escapeRegExp(product.unit ?? "")}",\\s*)(unit_mr: "[^"]*",\\s*)?`)
    source = source.replace(unitPattern, `$1unit_mr: "${unitMr}", `)
    console.log(`Translated ${product.name} -> ${nameMr}`)
  }

  writeFileSync(join(process.cwd(), "lib", "sample-data.ts"), source)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
