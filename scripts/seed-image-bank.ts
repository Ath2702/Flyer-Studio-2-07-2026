import { readdir, readFile } from "node:fs/promises"
import path from "node:path"

import { deriveSupabaseImageBankThumbnailUrl } from "../lib/image-bank-thumbnails"
import { imageBank } from "../lib/sample-data"
import { invalidateAllImageLibraryCaches } from "../lib/server/cache-invalidation"
import { IMAGE_BANK_MUTABLE_PUBLIC_CACHE_CONTROL } from "../lib/storage-cache-policy"
import { getSupabaseAdmin } from "../lib/supabase/admin"

function toDisplayName(canonicalName: string) {
  return canonicalName
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
}

async function main() {
  const supabase = getSupabaseAdmin()

  if (!supabase) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required to seed the image bank.")
  }

  const assetsDir = path.resolve(process.cwd(), "image-bank-assets")
  const files = (await readdir(assetsDir)).filter((file) => file.toLowerCase().endsWith(".png"))

  if (!files.length) {
    console.log("No PNG files found in image-bank-assets.")
    return
  }

  for (const file of files) {
    const canonicalName = path.basename(file, path.extname(file)).toLowerCase()
    const assetPath = path.join(assetsDir, file)
    const buffer = await readFile(assetPath)
    const storagePath = `${canonicalName}.png`
    const sample = imageBank.find((item) => item.canonical_name === canonicalName)

    const { error: uploadError } = await supabase.storage.from("image-bank").upload(storagePath, buffer, {
      cacheControl: IMAGE_BANK_MUTABLE_PUBLIC_CACHE_CONTROL,
      contentType: "image/png",
      upsert: true,
    })

    if (uploadError) {
      throw new Error(`Failed to upload ${file}: ${uploadError.message}`)
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("image-bank").getPublicUrl(storagePath)

    const row = {
      canonical_name: canonicalName,
      display_name: sample?.display_name ?? toDisplayName(canonicalName),
      category: sample?.category ?? null,
      image_url: publicUrl,
      thumb_url: deriveSupabaseImageBankThumbnailUrl(publicUrl),
      aliases: sample?.aliases ?? [],
      brand: sample?.brand ?? null,
      variants: sample?.variants ?? [],
    }

    const { data: existing, error: lookupError } = await supabase
      .from("image_bank")
      .select("id")
      .eq("canonical_name", canonicalName)
      .maybeSingle()

    if (lookupError) {
      throw new Error(`Failed to look up ${canonicalName}: ${lookupError.message}`)
    }

    const response = existing
      ? await supabase.from("image_bank").update(row).eq("id", existing.id)
      : await supabase.from("image_bank").insert(row)

    if (response.error) {
      throw new Error(`Failed to upsert ${canonicalName}: ${response.error.message}`)
    }

    console.log(`Seeded ${canonicalName}`)
  }

  await invalidateAllImageLibraryCaches()
  console.log(`Seeded ${files.length} image-bank PNG file(s).`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
