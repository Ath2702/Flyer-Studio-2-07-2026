import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = process.cwd();

const BUCKET = "header-images";
const REPORT_PATH = path.join(__dirname, "template-import-report.json");
const FILENAME_MAP_PATH = path.join(__dirname, "template-hero-filename-map.json");
const METADATA_MAP_PATH = path.join(__dirname, "template-metadata-map.json");

const args = new Set(process.argv.slice(2));
const isDryRun = args.has("--dry-run");
const isApply = args.has("--apply");
const shouldDeleteOld = args.has("--delete-old");
const shouldOverwrite = args.has("--overwrite");

if (!isDryRun && !isApply) {
  console.error(`
Usage:
  node scripts/normalize-header-images.mjs --dry-run
  node scripts/normalize-header-images.mjs --apply
  node scripts/normalize-header-images.mjs --apply --delete-old
  node scripts/normalize-header-images.mjs --apply --overwrite

Safety:
  --dry-run     Shows what will happen. No Supabase changes.
  --apply       Copies clean files and updates templates table.
  --delete-old  Deletes old bad filenames only after copy/update success.
  --overwrite   Allows overwriting existing clean filenames.
`);
  process.exit(1);
}

if (shouldDeleteOld && !isApply) {
  console.error("ERROR: --delete-old can only be used with --apply.");
  process.exit(1);
}

function loadEnvFile(fileName) {
  const envPath = path.join(projectRoot, fileName);
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, "utf8");

  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;

    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();

    value = value.replace(/^["']|["']$/g, "");

    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(".env.local");
loadEnvFile(".env");

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error(`
ERROR: Missing Supabase env vars.

Required in .env.local of the CORRECT active app folder:

NEXT_PUBLIC_SUPABASE_URL=https://ktlosjkidtwypppohiuf.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here

Do not commit .env.local.
Do not share service role key.
`);
  process.exit(1);
}

if (SERVICE_ROLE_KEY.includes("PASTE") || SERVICE_ROLE_KEY.length < 50) {
  console.error("ERROR: SUPABASE_SERVICE_ROLE_KEY does not look valid.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

function readJson(filePath, fallback) {
  if (!fs.existsSync(filePath)) {
    return fallback;
  }

  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    console.error(`ERROR: Could not parse JSON file: ${filePath}`);
    console.error(error.message);
    process.exit(1);
  }
}

const filenameMap = readJson(FILENAME_MAP_PATH, {});
const metadataMap = readJson(METADATA_MAP_PATH, {});

const STYLE_BY_CATEGORY = {
  "mens-grooming": {
    primary_color: "#0F172A",
    accent_color: "#38BDF8",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#38BDF8",
    grid_bg: "#EFF6FF",
    card_bg: "#FFFFFF",
    footer_bg: "#0F172A",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#38BDF8",
  },
  "beauty-hygiene": {
    primary_color: "#ED1648",
    accent_color: "#FFD700",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#ED1648",
    grid_bg: "#FFF5F7",
    card_bg: "#FFFFFF",
    footer_bg: "#2D3340",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FFD700",
  },
  "daily-staples": {
    primary_color: "#166534",
    accent_color: "#FACC15",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#84CC16",
    grid_bg: "#F7FEE7",
    card_bg: "#FFFFFF",
    footer_bg: "#14532D",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FACC15",
  },
  "weekend-offer": {
    primary_color: "#B91C1C",
    accent_color: "#FFD700",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#EAB308",
    grid_bg: "#FFF8E1",
    card_bg: "#FFFFFF",
    footer_bg: "#7A120F",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FFD700",
  },
  "oil-ghee": {
    primary_color: "#B45309",
    accent_color: "#FACC15",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#F59E0B",
    grid_bg: "#FFFBEB",
    card_bg: "#FFFFFF",
    footer_bg: "#78350F",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FACC15",
  },
  "masala-spices": {
    primary_color: "#B91C1C",
    accent_color: "#F97316",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#FB923C",
    grid_bg: "#FFF7ED",
    card_bg: "#FFFFFF",
    footer_bg: "#7C2D12",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#F97316",
  },
  "pantry-kitchen": {
    primary_color: "#92400E",
    accent_color: "#FACC15",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#D97706",
    grid_bg: "#FFFBEB",
    card_bg: "#FFFFFF",
    footer_bg: "#78350F",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FACC15",
  },
  "dairy-breakfast": {
    primary_color: "#0EA5E9",
    accent_color: "#FFD700",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#0EA5E9",
    grid_bg: "#F0F9FF",
    card_bg: "#FFFFFF",
    footer_bg: "#0F172A",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FFD700",
  },
  "tea-biscuits": {
    primary_color: "#92400E",
    accent_color: "#FACC15",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#D97706",
    grid_bg: "#FFFBEB",
    card_bg: "#FFFFFF",
    footer_bg: "#78350F",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FACC15",
  },
  "laundry-care": {
    primary_color: "#2563EB",
    accent_color: "#38BDF8",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#3B82F6",
    grid_bg: "#EFF6FF",
    card_bg: "#FFFFFF",
    footer_bg: "#1E3A8A",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#38BDF8",
  },
  "home-cleaning": {
    primary_color: "#0891B2",
    accent_color: "#A3E635",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#22D3EE",
    grid_bg: "#ECFEFF",
    card_bg: "#FFFFFF",
    footer_bg: "#164E63",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#A3E635",
  },
  "seasonal-summer": {
    primary_color: "#F97316",
    accent_color: "#22C55E",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#FDBA74",
    grid_bg: "#FFF7ED",
    card_bg: "#FFFFFF",
    footer_bg: "#7C2D12",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#22C55E",
  },
  "seasonal-monsoon": {
    primary_color: "#0EA5E9",
    accent_color: "#A3E635",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#38BDF8",
    grid_bg: "#F0F9FF",
    card_bg: "#FFFFFF",
    footer_bg: "#075985",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#A3E635",
  },
  "fresh-produce": {
    primary_color: "#16A34A",
    accent_color: "#FACC15",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#22C55E",
    grid_bg: "#F0FDF4",
    card_bg: "#FFFFFF",
    footer_bg: "#14532D",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FACC15",
  },
  "festival-offer": {
    primary_color: "#B91C1C",
    accent_color: "#FFD700",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#F59E0B",
    grid_bg: "#FFF7ED",
    card_bg: "#FFFFFF",
    footer_bg: "#7A120F",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FFD700",
  },
  "flash-sale": {
    primary_color: "#ED1648",
    accent_color: "#FFD700",
    price_badge_color: "#ED1648",
    discount_badge_bg: "#15803D",
    grid_border_color: "#ED1648",
    grid_bg: "#FFF5F7",
    card_bg: "#FFFFFF",
    footer_bg: "#2D3340",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FFD700",
  },
};

const STYLE_CATEGORY_ALIASES = {
  "general-grocery": "weekend-offer",
  staples: "daily-staples",
  "cooking-oil-ghee": "oil-ghee",
  "beauty-personal-care": "beauty-hygiene",
  "bathroom-hygiene": "beauty-hygiene",
  "beverages-coolers": "seasonal-summer",
  "kitchen-cleaning": "home-cleaning",
  "toilet-cleaning": "home-cleaning",
  "snacks-namkeen": "weekend-offer",
};

function styleForMetadata(meta) {
  const styleKey = meta.primary_product_category || meta.category;
  const alias = STYLE_CATEGORY_ALIASES[styleKey];
  return (
    STYLE_BY_CATEGORY[styleKey] ||
    STYLE_BY_CATEGORY[alias] ||
    STYLE_BY_CATEGORY[meta.category] ||
    STYLE_BY_CATEGORY["weekend-offer"]
  );
}

const report = {
  mode: isDryRun ? "dry-run" : "apply",
  copied: [],
  updatedRows: [],
  skipped: [],
  unmappedFiles: [],
  conflicts: [],
  deletedOld: [],
  oldFilesLeft: [],
  errors: [],
};

function isImageFile(fileName) {
  return /\.(png|jpg|jpeg|webp)$/i.test(fileName);
}

function isGenericBadName(fileName) {
  return (
    /^chatgpt/i.test(fileName) ||
    /^image\s*\(/i.test(fileName) ||
    /^image\./i.test(fileName) ||
    /^download/i.test(fileName) ||
    /^untitled/i.test(fileName)
  );
}

function slugifyFileName(fileName) {
  const ext = path.extname(fileName).toLowerCase() || ".png";
  const base = path.basename(fileName, path.extname(fileName));

  const slug = base
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['']/g, "")
    .replace(/[,]/g, "")
    .replace(/[_]+/g, "-")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return `${slug}${ext === ".jpeg" ? ".jpg" : ext}`;
}

function getTargetFileName(oldName) {
  const exact = filenameMap[oldName];
  if (exact) return exact;

  if (isGenericBadName(oldName)) return null;

  return slugifyFileName(oldName);
}

function slugFromFileName(fileName) {
  return path.basename(fileName, path.extname(fileName));
}

function getPublicUrl(filePath) {
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(filePath);
  return data.publicUrl;
}

async function listAllStorageFiles(prefix = "") {
  const { data, error } = await supabase.storage.from(BUCKET).list(prefix, {
    limit: 1000,
    offset: 0,
    sortBy: { column: "name", order: "asc" },
  });

  if (error) {
    throw new Error(`Could not list bucket ${BUCKET}: ${error.message}`);
  }

  const files = [];

  for (const item of data || []) {
    const fullPath = prefix ? `${prefix}/${item.name}` : item.name;

    if (item.id === null || item.metadata === null) {
      const nested = await listAllStorageFiles(fullPath);
      files.push(...nested);
    } else {
      files.push(fullPath);
    }
  }

  return files;
}

async function storageFileExists(filePath) {
  const dir = path.dirname(filePath);
  const fileName = path.basename(filePath);
  const folder = dir === "." ? "" : dir;

  const { data, error } = await supabase.storage.from(BUCKET).list(folder, {
    limit: 1000,
    offset: 0,
  });

  if (error) return false;

  return (data || []).some((item) => item.name === fileName);
}

function getDefaultMetadata(slug) {
  const title = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return {
    name: title,
    description: `${title} flyer template.`,
    category: "weekend-offer",
    campaign_type: "special-offer",
    campaign_label: "Special Offer",
    primary_product_category: "general-grocery",
    product_categories: ["general-grocery"],
    occasion_key: null,
    occasion_label: null,
    tags: ["grocery", "offers", "supermarket"],
    sort_order: 100,
  };
}

function buildTemplatePayload(slug, publicUrl) {
  const meta = metadataMap[slug] || getDefaultMetadata(slug);
  const style = styleForMetadata(meta);

  return {
    slug,
    name: meta.name,
    description: meta.description || `${meta.name} flyer template.`,
    category: meta.category,
    campaign_type: meta.campaign_type,
    campaign_label: meta.campaign_label,
    primary_product_category: meta.primary_product_category,
    product_categories: meta.product_categories || [],
    occasion_key: meta.occasion_key || null,
    occasion_label: meta.occasion_label || null,
    tags: meta.tags || [meta.category],
    product_slots: meta.product_slots || 15,
    supports_grid_edit: true,
    is_pro: false,
    badges: meta.badges || ["new"],
    sort_order: meta.sort_order || 100,
    hero_image_url: publicUrl,
    preview_image_url: publicUrl,
    hero_mode: "designed_image",
    grid_layout_type: meta.grid_layout_type || "uniform_5x3",
    style_json: style,
    layout_json: {},
    default_copy: {},
    is_active: true,
    is_published: true,
    language: "en",
    language_label: "English",
    template_group_key: slug,
  };
}

function buildMinimalPayload(fullPayload) {
  return {
    slug: fullPayload.slug,
    name: fullPayload.name,
    description: fullPayload.description,
    category: fullPayload.category,
    tags: fullPayload.tags,
    product_slots: fullPayload.product_slots,
    supports_grid_edit: fullPayload.supports_grid_edit,
    is_pro: fullPayload.is_pro,
    badges: fullPayload.badges,
    sort_order: fullPayload.sort_order,
    hero_image_url: fullPayload.hero_image_url,
    preview_image_url: fullPayload.preview_image_url,
    is_active: fullPayload.is_active,
    is_published: fullPayload.is_published,
  };
}

async function upsertTemplate(payload) {
  const { error } = await supabase
    .from("templates")
    .upsert(payload, { onConflict: "slug" });

  if (!error) return { usedMinimalPayload: false };

  const message = error.message || "";

  const canRetryMinimal =
    message.includes("column") ||
    message.includes("schema cache") ||
    message.includes("could not find");

  if (!canRetryMinimal) {
    throw error;
  }

  const minimalPayload = buildMinimalPayload(payload);

  const retry = await supabase
    .from("templates")
    .upsert(minimalPayload, { onConflict: "slug" });

  if (retry.error) {
    throw retry.error;
  }

  return { usedMinimalPayload: true };
}

async function copyStorageFile(oldPath, newPath) {
  if (oldPath === newPath) {
    return { status: "same-file" };
  }

  const exists = await storageFileExists(newPath);

  if (exists && !shouldOverwrite) {
    return { status: "already-exists" };
  }

  if (exists && shouldOverwrite) {
    const removed = await supabase.storage.from(BUCKET).remove([newPath]);
    if (removed.error) {
      throw new Error(`Could not overwrite existing ${newPath}: ${removed.error.message}`);
    }
  }

  const { error } = await supabase.storage.from(BUCKET).copy(oldPath, newPath);

  if (error) {
    throw new Error(`Copy failed ${oldPath} -> ${newPath}: ${error.message}`);
  }

  const copiedExists = await storageFileExists(newPath);

  if (!copiedExists) {
    throw new Error(`Copy verification failed for ${newPath}`);
  }

  return { status: "copied" };
}

async function deleteOldFile(oldPath, newPath) {
  if (oldPath === newPath) return;

  const { error } = await supabase.storage.from(BUCKET).remove([oldPath]);

  if (error) {
    throw new Error(`Could not delete old file ${oldPath}: ${error.message}`);
  }
}

async function main() {
  console.log(`Mode: ${isDryRun ? "DRY RUN" : "APPLY"}`);
  console.log(`Bucket: ${BUCKET}`);
  console.log(`Project: ${SUPABASE_URL}`);
  console.log("");

  const allFiles = await listAllStorageFiles();
  const imageFiles = allFiles.filter((file) => isImageFile(file));

  if (imageFiles.length === 0) {
    console.log("No image files found in header-images bucket.");
    return;
  }

  console.log(`Found ${imageFiles.length} image file(s).`);
  console.log("");

  for (const oldPath of imageFiles) {
    const oldName = path.basename(oldPath);
    const targetName = getTargetFileName(oldName);

    if (!targetName) {
      report.unmappedFiles.push(oldPath);
      console.log(`UNMAPPED: ${oldPath}`);
      continue;
    }

    const newPath = oldPath.includes("/")
      ? `${path.dirname(oldPath)}/${targetName}`
      : targetName;

    const slug = slugFromFileName(targetName);
    const publicUrl = getPublicUrl(newPath);
    const payload = buildTemplatePayload(slug, publicUrl);

    const planned = {
      oldPath,
      newPath,
      slug,
      name: payload.name,
      category: payload.category,
      publicUrl,
    };

    if (isDryRun) {
      const exists = await storageFileExists(newPath);

      if (oldPath !== newPath && exists && !shouldOverwrite) {
        report.conflicts.push({
          ...planned,
          reason: "Clean filename already exists. Will not overwrite without --overwrite.",
        });

        console.log(`CONFLICT: ${oldPath} -> ${newPath} already exists`);
        continue;
      }

      report.skipped.push({
        ...planned,
        reason: "dry-run only",
      });

      console.log(`DRY RUN: ${oldPath} -> ${newPath}`);
      console.log(`         template slug: ${slug}`);
      continue;
    }

    try {
      const copyResult = await copyStorageFile(oldPath, newPath);

      if (copyResult.status === "copied") {
        report.copied.push(planned);
        console.log(`COPIED: ${oldPath} -> ${newPath}`);
      } else if (copyResult.status === "same-file") {
        console.log(`SAME FILE: ${oldPath}`);
      } else if (copyResult.status === "already-exists") {
        report.conflicts.push({
          ...planned,
          reason: "Clean filename already exists. Skipped copy.",
        });

        console.log(`EXISTS: ${newPath}`);
      }

      const upsertResult = await upsertTemplate(payload);

      report.updatedRows.push({
      slug,
      name: payload.name,
      category: payload.category,
      campaign_type: payload.campaign_type,
      primary_product_category: payload.primary_product_category,
      publicUrl,
      usedMinimalPayload: upsertResult.usedMinimalPayload,
    });

      console.log(`UPDATED ROW: ${slug}`);

      if (shouldDeleteOld && oldPath !== newPath) {
        await deleteOldFile(oldPath, newPath);
        report.deletedOld.push(oldPath);
        console.log(`DELETED OLD: ${oldPath}`);
      } else if (oldPath !== newPath) {
        report.oldFilesLeft.push(oldPath);
      }
    } catch (error) {
      report.errors.push({
        file: oldPath,
        target: newPath,
        message: error.message,
      });

      console.error(`ERROR: ${oldPath}`);
      console.error(error.message);
    }
  }

  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));

  console.log("");
  console.log("DONE");
  console.log(`Report written to: ${REPORT_PATH}`);
  console.log("");
  console.log("Summary:");
  console.log(`Copied: ${report.copied.length}`);
  console.log(`Updated template rows: ${report.updatedRows.length}`);
  console.log(`Unmapped files: ${report.unmappedFiles.length}`);
  console.log(`Conflicts: ${report.conflicts.length}`);
  console.log(`Errors: ${report.errors.length}`);

  if (report.errors.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("FATAL ERROR:");
  console.error(error);
  process.exit(1);
});
