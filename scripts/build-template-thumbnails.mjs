#!/usr/bin/env node
// Pre-generate small WebP thumbnails for every hero PNG under
// public/templates/hero/ (English) and public/templates/hero/mr/ (Marathi).
// The /templates page reads these tiny variants instead of the multi-MB
// originals, which is what makes the page feel instant on first visit.
//
// Outputs per source <slug>.png:
//   public/templates/thumbs/<slug>.webp        — 400×225 @ q72, ~20-30 KB
//   public/templates/thumbs/<slug>.blur.txt    — base64 blurDataURL for
//                                                placeholder="blur"
//
// Marathi heroes write to public/templates/thumbs/mr/<slug>.webp.
//
// Idempotent: skips a thumbnail when both source mtime is older than thumb
// mtime AND the blur file exists. Pass --force to regenerate everything.

import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import sharp from "sharp"

const __filename = fileURLToPath(import.meta.url)
const ROOT = path.resolve(path.dirname(__filename), "..")
const SRC_ROOTS = [
  { dir: path.join(ROOT, "public", "templates", "hero"), subdir: "" },
  { dir: path.join(ROOT, "public", "templates", "hero", "mr"), subdir: "mr" },
  { dir: path.join(ROOT, "public", "templates", "hero", "hi"), subdir: "hi" },
]
const SUPABASE_CACHE_DIR = path.join(ROOT, "public", "templates", "hero-supabase-cache")
const SUPABASE_BUCKET = "header-images"
const OUT_ROOT = path.join(ROOT, "public", "templates", "thumbs")
const THUMB_WIDTH = 400
const THUMB_HEIGHT = 225
const QUALITY = 72
const BLUR_WIDTH = 12
const BLUR_HEIGHT = 7
const FORCE = process.argv.includes("--force")

async function exists(target) {
  try {
    await stat(target)
    return true
  } catch {
    return false
  }
}

async function isStale(srcPath, thumbPath, blurPath) {
  if (FORCE) return true
  if (!(await exists(thumbPath)) || !(await exists(blurPath))) return true
  const [srcStat, thumbStat] = await Promise.all([stat(srcPath), stat(thumbPath)])
  return srcStat.mtimeMs > thumbStat.mtimeMs
}

async function buildOne(srcPath, outDir, baseName) {
  const thumbPath = path.join(outDir, `${baseName}.webp`)
  const blurPath = path.join(outDir, `${baseName}.blur.txt`)

  if (!(await isStale(srcPath, thumbPath, blurPath))) {
    return { skipped: true, baseName }
  }

  await mkdir(outDir, { recursive: true })

  await sharp(srcPath)
    .resize(THUMB_WIDTH, THUMB_HEIGHT, { fit: "cover", position: "centre" })
    .webp({ quality: QUALITY, effort: 5 })
    .toFile(thumbPath)

  const blurBuffer = await sharp(srcPath)
    .resize(BLUR_WIDTH, BLUR_HEIGHT, { fit: "cover", position: "centre" })
    .webp({ quality: 35 })
    .toBuffer()
  const blurDataUrl = `data:image/webp;base64,${blurBuffer.toString("base64")}`
  await writeFile(blurPath, blurDataUrl, "utf8")

  const thumbStat = await stat(thumbPath)
  return { skipped: false, baseName, thumbBytes: thumbStat.size, blurBytes: blurDataUrl.length }
}

async function processRoot({ dir, subdir }) {
  if (!(await exists(dir))) return { total: 0, built: 0, bytes: 0 }
  const entries = await readdir(dir, { withFileTypes: true })
  const pngFiles = entries.filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".png"))
  const outDir = subdir ? path.join(OUT_ROOT, subdir) : OUT_ROOT

  let built = 0
  let bytes = 0
  for (const file of pngFiles) {
    const baseName = file.name.replace(/\.png$/i, "")
    const result = await buildOne(path.join(dir, file.name), outDir, baseName)
    if (!result.skipped) {
      built += 1
      bytes += result.thumbBytes ?? 0
      process.stdout.write(
        `  ✓ ${subdir ? subdir + "/" : ""}${result.baseName}  ${((result.thumbBytes ?? 0) / 1024).toFixed(1)} KB thumb + ${((result.blurBytes ?? 0) / 1024).toFixed(1)} KB blur\n`
      )
    }
  }
  return { total: pngFiles.length, built, bytes }
}

async function buildBlurMap() {
  const map = { en: {}, mr: {}, hi: {} }
  for (const { subdir } of SRC_ROOTS) {
    const dir = subdir ? path.join(OUT_ROOT, subdir) : OUT_ROOT
    if (!(await exists(dir))) continue
    const entries = await readdir(dir, { withFileTypes: true })
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith(".blur.txt")) continue
      const slug = entry.name.replace(/\.blur\.txt$/, "")
      const dataUrl = (await readFile(path.join(dir, entry.name), "utf8")).trim()
      const lang = subdir || "en"
      map[lang][slug] = dataUrl
    }
  }
  const outFile = path.join(ROOT, "lib", "generated", "template-thumb-map.json")
  await mkdir(path.dirname(outFile), { recursive: true })
  await writeFile(outFile, JSON.stringify(map, null, 2), "utf8")
  return outFile
}

async function loadEnv() {
  const envPath = path.join(ROOT, ".env.local")
  if (!(await exists(envPath))) return {}
  const text = await readFile(envPath, "utf8")
  const env = {}
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/)
    if (!match) continue
    let value = match[2].trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    env[match[1]] = value
  }
  return env
}

async function collectLocalTemplateSlugs() {
  // Slugs hardcoded in lib/sample-templates.ts. Lightweight regex avoids
  // loading the TS module graph just to list slugs.
  const file = await readFile(path.join(ROOT, "lib", "sample-templates.ts"), "utf8")
  const seen = new Set()
  const re = /slug:\s*"([a-z0-9][a-z0-9-]+)"/g
  let match
  while ((match = re.exec(file)) !== null) seen.add(match[1])
  return Array.from(seen)
}

async function fetchRemoteTemplateRows(env) {
  // Read every active template row from Supabase. Anon key is enough — the
  // templates table has a public-read policy. Returns [{slug, heroUrl}, ...].
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!supabaseUrl || !anonKey) return []
  try {
    const url = `${supabaseUrl.replace(/\/$/, "")}/rest/v1/templates?select=slug,hero_image_url,preview_image_url`
    const response = await fetch(url, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    })
    if (!response.ok) return []
    const rows = await response.json()
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

async function fetchHero(url) {
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const buffer = Buffer.from(await response.arrayBuffer())
    return buffer
  } catch {
    return null
  }
}

async function ensureSupabaseSources(env) {
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!supabaseUrl) {
    console.log("  (no NEXT_PUBLIC_SUPABASE_URL — skipping Supabase fetch)")
    return { fetched: 0, missing: 0 }
  }

  // Authoritative slug list = Supabase templates table ∪ local sample-templates.ts.
  const [localSlugs, remoteRows] = await Promise.all([
    collectLocalTemplateSlugs(),
    fetchRemoteTemplateRows(env),
  ])
  const supabaseConvention = (slug) =>
    `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${SUPABASE_BUCKET}/${encodeURIComponent(slug)}.png`

  const wanted = new Map()
  for (const slug of localSlugs) {
    const base = slug.replace(/-mr$/, "")
    wanted.set(base, supabaseConvention(base))
  }
  for (const row of remoteRows) {
    if (!row?.slug) continue
    const base = String(row.slug).replace(/-mr$/, "")
    const heroUrl = row.preview_image_url || row.hero_image_url || supabaseConvention(base)
    wanted.set(base, heroUrl)
  }

  // Skip slugs whose hero already exists locally (any source root).
  const existingLocal = new Set()
  for (const { dir } of SRC_ROOTS) {
    if (!(await exists(dir))) continue
    const entries = await readdir(dir)
    for (const entry of entries) {
      if (entry.toLowerCase().endsWith(".png")) existingLocal.add(entry.replace(/\.png$/i, ""))
    }
  }

  await mkdir(SUPABASE_CACHE_DIR, { recursive: true })
  let fetched = 0
  let cached = 0
  let missing = 0
  for (const [slug, url] of wanted) {
    if (existingLocal.has(slug)) continue
    const dest = path.join(SUPABASE_CACHE_DIR, `${slug}.png`)
    if (await exists(dest)) {
      cached += 1
      continue
    }
    const buffer = await fetchHero(url)
    if (!buffer) {
      missing += 1
      continue
    }
    await writeFile(dest, buffer)
    fetched += 1
    process.stdout.write(`  ↓ supabase ${slug}.png  ${(buffer.length / 1024).toFixed(1)} KB\n`)
  }
  if (fetched || cached || missing) {
    console.log(`  Supabase: ${fetched} fetched, ${cached} cached, ${missing} missing-from-bucket`)
  }
  // Add the cache dir as a source root so the thumbnail pass picks it up.
  SRC_ROOTS.push({ dir: SUPABASE_CACHE_DIR, subdir: "" })
  return { fetched, missing }
}

async function main() {
  console.log(`Building template thumbnails → ${path.relative(ROOT, OUT_ROOT)}/`)
  if (FORCE) console.log("  (--force: regenerating all)")

  const env = await loadEnv()
  await ensureSupabaseSources(env)

  let grandTotal = 0
  let grandBuilt = 0
  let grandBytes = 0
  for (const root of SRC_ROOTS) {
    const { total, built, bytes } = await processRoot(root)
    grandTotal += total
    grandBuilt += built
    grandBytes += bytes
  }

  if (grandBuilt === 0) {
    console.log(`  All ${grandTotal} thumbnails up to date.`)
  } else {
    console.log(
      `\n  Built ${grandBuilt}/${grandTotal} thumbnails  (${(grandBytes / 1024).toFixed(1)} KB total new output)`
    )
  }

  const mapFile = await buildBlurMap()
  console.log(`  Blur map → ${path.relative(ROOT, mapFile)}`)
}

main().catch((error) => {
  console.error("[build-template-thumbnails] failed:", error)
  process.exit(1)
})
