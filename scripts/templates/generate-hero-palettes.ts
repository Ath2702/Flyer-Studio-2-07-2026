import { createHash } from "node:crypto"
import { existsSync } from "node:fs"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { inflateSync } from "node:zlib"

import { buildPaletteFromPixels } from "../../lib/palette"
import { buildPaletteWrapper, isPaletteWrapper, type PaletteWrapper } from "../../lib/palette/wrapper"
import { sampleTemplates } from "../../lib/sample-templates"
import { normalizeTemplatePalette } from "../../lib/template-palette"
import type { TemplateDefinition } from "../../lib/types"

type SourceMode = "samples" | "supabase"

type PaletteReportRow = {
  slug: string
  heroImageUrl: string
  palette_source: PaletteWrapper["palette_source"]
  gridBackground: string
  gridGutter: string
  gridBorder: string
  footerBackground: string
  footerText: string
  priceBadgeBackground: string
  dateBadgeBackground: string
  why: string
  cameFrom: "image-analysis" | "stored-palette" | "fallback"
  needsPalette: boolean
  existingPaletteSource?: string
  proposed: PaletteWrapper
  error?: string
}

const args = new Set(process.argv.slice(2))
const sourceMode: SourceMode = args.has("--source=supabase") ? "supabase" : "samples"
const shouldApply = args.has("--apply")
const shouldFetchRemote = args.has("--fetch-remote")
const reportArg = process.argv.find((arg) => arg.startsWith("--report="))
const limitArg = process.argv.find((arg) => arg.startsWith("--limit="))
const limit = limitArg ? Number(limitArg.split("=")[1]) : undefined

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = process.cwd()
const reportPath = reportArg
  ? path.resolve(projectRoot, reportArg.slice("--report=".length))
  : path.join(__dirname, "hero-palette-report.json")

function usage() {
  console.log(`
Usage:
  npx tsx scripts/templates/generate-hero-palettes.ts
  npx tsx scripts/templates/generate-hero-palettes.ts --limit=5
  npx tsx scripts/templates/generate-hero-palettes.ts --fetch-remote
  npx tsx scripts/templates/generate-hero-palettes.ts --source=supabase --apply

Safety:
  Default mode reads local sample templates and writes a report only.
  --apply only mutates Supabase when paired with --source=supabase and service-role env vars.
  Remote hero URLs are skipped unless --fetch-remote is provided.
`)
}

if (args.has("--help")) {
  usage()
  process.exit(0)
}

if (shouldApply && sourceMode !== "supabase") {
  console.error("ERROR: --apply is only supported with --source=supabase.")
  process.exit(1)
}

function loadEnvFile(fileName: string) {
  const envPath = path.join(projectRoot, fileName)
  if (!existsSync(envPath)) return
  const content = require("node:fs").readFileSync(envPath, "utf8") as string
  for (const line of content.split("\n")) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#")) continue
    const eq = trimmed.indexOf("=")
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "")
    if (!process.env[key]) process.env[key] = value
  }
}

function isHttpUrl(value: string) {
  return /^https?:\/\//i.test(value)
}

function heroPathToLocalFile(heroImageUrl: string): string | null {
  if (!heroImageUrl.startsWith("/")) return null
  return path.join(projectRoot, "public", heroImageUrl.replace(/^\//, ""))
}

function paeth(a: number, b: number, c: number) {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  if (pb <= pc) return b
  return c
}

function readUInt32(buffer: Buffer, offset: number) {
  return buffer.readUInt32BE(offset)
}

function decodePng(buffer: Buffer): { width: number; height: number; pixels: number[] } {
  const signature = "89504e470d0a1a0a"
  if (buffer.subarray(0, 8).toString("hex") !== signature) {
    throw new Error("Not a PNG file")
  }

  let offset = 8
  let width = 0
  let height = 0
  let bitDepth = 0
  let colorType = 0
  let interlace = 0
  const idat: Buffer[] = []

  while (offset < buffer.length) {
    const length = readUInt32(buffer, offset)
    const type = buffer.subarray(offset + 4, offset + 8).toString("ascii")
    const data = buffer.subarray(offset + 8, offset + 8 + length)
    offset += 12 + length

    if (type === "IHDR") {
      width = readUInt32(data, 0)
      height = readUInt32(data, 4)
      bitDepth = data[8]
      colorType = data[9]
      interlace = data[12]
    } else if (type === "IDAT") {
      idat.push(data)
    } else if (type === "IEND") {
      break
    }
  }

  if (bitDepth !== 8) throw new Error(`Unsupported PNG bit depth ${bitDepth}`)
  if (interlace !== 0) throw new Error("Interlaced PNGs are not supported by this report script")
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 0 ? 1 : 0
  if (!channels) throw new Error(`Unsupported PNG color type ${colorType}`)

  const raw = inflateSync(Buffer.concat(idat))
  const bytesPerPixel = channels
  const stride = width * channels
  const rows: Buffer[] = []
  let rawOffset = 0
  let previous = Buffer.alloc(stride)

  for (let y = 0; y < height; y += 1) {
    const filter = raw[rawOffset]
    rawOffset += 1
    const scanline = Buffer.from(raw.subarray(rawOffset, rawOffset + stride))
    rawOffset += stride
    const recon = Buffer.alloc(stride)

    for (let x = 0; x < stride; x += 1) {
      const left = x >= bytesPerPixel ? recon[x - bytesPerPixel] : 0
      const up = previous[x] ?? 0
      const upLeft = x >= bytesPerPixel ? previous[x - bytesPerPixel] ?? 0 : 0
      const value = scanline[x]
      if (filter === 0) recon[x] = value
      else if (filter === 1) recon[x] = (value + left) & 0xff
      else if (filter === 2) recon[x] = (value + up) & 0xff
      else if (filter === 3) recon[x] = (value + Math.floor((left + up) / 2)) & 0xff
      else if (filter === 4) recon[x] = (value + paeth(left, up, upLeft)) & 0xff
      else throw new Error(`Unsupported PNG filter ${filter}`)
    }

    rows.push(recon)
    previous = recon
  }

  const pixels: number[] = []
  for (const row of rows) {
    for (let x = 0; x < width; x += 1) {
      const i = x * channels
      if (channels === 4) pixels.push(row[i], row[i + 1], row[i + 2], row[i + 3])
      else if (channels === 3) pixels.push(row[i], row[i + 1], row[i + 2], 255)
      else pixels.push(row[i], row[i], row[i], 255)
    }
  }

  return { width, height, pixels }
}

function downsample(input: { width: number; height: number; pixels: number[] }, maxSize = 96) {
  if (input.width <= maxSize && input.height <= maxSize) return input
  const scale = Math.min(maxSize / input.width, maxSize / input.height)
  const width = Math.max(1, Math.round(input.width * scale))
  const height = Math.max(1, Math.round(input.height * scale))
  const pixels: number[] = []

  for (let y = 0; y < height; y += 1) {
    const sourceY = Math.min(input.height - 1, Math.floor(y / scale))
    for (let x = 0; x < width; x += 1) {
      const sourceX = Math.min(input.width - 1, Math.floor(x / scale))
      const index = (sourceY * input.width + sourceX) * 4
      pixels.push(input.pixels[index], input.pixels[index + 1], input.pixels[index + 2], input.pixels[index + 3])
    }
  }

  return { width, height, pixels }
}

async function readHeroBuffer(heroImageUrl: string): Promise<Buffer | null> {
  const localFile = heroPathToLocalFile(heroImageUrl)
  if (localFile && existsSync(localFile)) return readFile(localFile)

  if (isHttpUrl(heroImageUrl) && shouldFetchRemote) {
    const response = await fetch(heroImageUrl)
    if (!response.ok) throw new Error(`HTTP ${response.status} while fetching hero`)
    return Buffer.from(await response.arrayBuffer())
  }

  return null
}

async function loadSupabaseTemplates(): Promise<TemplateDefinition[]> {
  loadEnvFile(".env.local")
  loadEnvFile(".env")

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY")

  const { createClient } = await import("@supabase/supabase-js")
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await supabase.from("templates").select("*")
  if (error) throw error
  return (data ?? []).map((row) => ({
    ...(row as Record<string, unknown>),
    slug: String((row as Record<string, unknown>).slug),
    name: String((row as Record<string, unknown>).name ?? (row as Record<string, unknown>).slug),
    hero_image_url: String((row as Record<string, unknown>).hero_image_url ?? (row as Record<string, unknown>).preview_image_url ?? ""),
    preview_image_url: String((row as Record<string, unknown>).preview_image_url ?? (row as Record<string, unknown>).hero_image_url ?? ""),
    style: normalizeTemplatePalette((row as Record<string, unknown>).style_json as Record<string, unknown> | undefined),
    style_json: (row as Record<string, unknown>).style_json as Record<string, unknown> | undefined,
  })) as TemplateDefinition[]
}

function fallbackWrapper(template: TemplateDefinition, reason: string): PaletteWrapper {
  return buildPaletteWrapper({
    palette: normalizeTemplatePalette(template.style_json ?? template.style),
    source: "fallback",
    confidence_score: 0,
    warnings: [reason],
  })
}

async function buildRow(template: TemplateDefinition): Promise<PaletteReportRow> {
  const heroImageUrl = template.preview_image_url || template.hero_image_url
  const existingSource = isPaletteWrapper(template.style_json) ? template.style_json.palette_source : undefined
  const needsPalette = !isPaletteWrapper(template.style_json) || !template.style_json.palette_custom

  try {
    const buffer = await readHeroBuffer(heroImageUrl)
    if (!buffer) {
      const proposed = fallbackWrapper(template, "hero-image-not-readable")
      return reportRow(template, heroImageUrl, proposed, "fallback", needsPalette, existingSource, "Could not read hero image; kept normalized stored/template palette.", "hero image not readable")
    }

    const decoded = downsample(decodePng(buffer))
    const hash = createHash("sha256").update(buffer).digest("hex").slice(0, 16)
    const proposed = buildPaletteFromPixels(decoded.pixels, {
      width: decoded.width,
      height: decoded.height,
      imageHash: hash,
    })
    return reportRow(template, heroImageUrl, proposed, "image-analysis", needsPalette, existingSource, "Dominant edge/background zones from the hero image were sampled and mapped to flyer roles.")
  } catch (error) {
    const proposed = fallbackWrapper(template, "image-analysis-failed")
    return reportRow(
      template,
      heroImageUrl,
      proposed,
      "fallback",
      needsPalette,
      existingSource,
      "Image analysis failed; kept normalized stored/template palette.",
      error instanceof Error ? error.message : String(error)
    )
  }
}

function reportRow(
  template: TemplateDefinition,
  heroImageUrl: string,
  proposed: PaletteWrapper,
  cameFrom: PaletteReportRow["cameFrom"],
  needsPalette: boolean,
  existingPaletteSource: string | undefined,
  why: string,
  error?: string
): PaletteReportRow {
  const custom = proposed.palette_custom
  return {
    slug: template.slug,
    heroImageUrl,
    palette_source: proposed.palette_source,
    gridBackground: custom.gridBackground,
    gridGutter: custom.gridGutter,
    gridBorder: custom.gridBorder,
    footerBackground: custom.footerBackground,
    footerText: custom.footerText,
    priceBadgeBackground: custom.priceBadgeBackground,
    dateBadgeBackground: custom.dateBadgeBackground,
    why,
    cameFrom,
    needsPalette,
    existingPaletteSource,
    proposed,
    ...(error ? { error } : {}),
  }
}

async function applyRows(rows: PaletteReportRow[]) {
  loadEnvFile(".env.local")
  loadEnvFile(".env")
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY")

  const { createClient } = await import("@supabase/supabase-js")
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  for (const row of rows) {
    const { error } = await supabase.from("templates").update({ style_json: row.proposed }).eq("slug", row.slug)
    if (error) throw error
  }
}

async function main() {
  const templates = sourceMode === "supabase" ? await loadSupabaseTemplates() : sampleTemplates
  const selected = Number.isFinite(limit) && limit ? templates.slice(0, Math.max(0, Number(limit))) : templates
  const rows = []

  for (const template of selected) {
    if (!template.hero_image_url && !template.preview_image_url) continue
    rows.push(await buildRow(template))
  }

  if (shouldApply) await applyRows(rows)

  const report = {
    generated_at: new Date().toISOString(),
    mode: shouldApply ? "apply" : "dry-run",
    source: sourceMode,
    applied: shouldApply,
    count: rows.length,
    rows,
  }

  await mkdir(path.dirname(reportPath), { recursive: true })
  await writeFile(reportPath, JSON.stringify(report, null, 2))

  console.log(`${shouldApply ? "Applied" : "Prepared"} ${rows.length} palette proposal(s).`)
  console.log(`Report: ${reportPath}`)
  for (const row of rows.slice(0, 5)) {
    console.log(`${row.slug}: ${row.palette_source} grid=${row.gridBackground} footer=${row.footerBackground} price=${row.priceBadgeBackground}`)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
