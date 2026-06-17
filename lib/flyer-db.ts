import { getBrowserSupabase } from "@/lib/supabase/client"
import { getTemplateBySlug } from "@/lib/sample-templates"
import type { FlyerZones, Lang, ProductState } from "@/lib/types"

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const FLYER_ZONES_STORAGE_PREFIX = "shelfsnap_flyer_zones_v1:"
const FLYER_METADATA_STORAGE_PREFIX = "shelfsnap_flyer_metadata_v1:"

export type FlyerHistoryStatus = "unfinished" | "saved" | "downloaded" | "shared" | "printed"
export type FlyerExportFormat = "png" | "jpg" | "pdf"
export type FlyerExportAction = "downloaded" | "shared" | "printed"

export interface FlyerExportSnapshot {
  zones: FlyerZones
  productStates: ProductState[]
}

export interface FlyerExportMetadataOptions {
  action: FlyerExportAction
  format: FlyerExportFormat
  snapshot?: FlyerExportSnapshot
}

export interface FlyerSaveOptions {
  title?: string | null
  createVersion?: boolean
  reason?: "manual" | "autosave" | "export"
}

interface LocalFlyerMetadata {
  id: string
  title?: string | null
  status?: FlyerHistoryStatus | string | null
  created_at?: string | null
  updated_at?: string | null
  template_slug?: string | null
  template_name?: string | null
  language?: Lang | null
  preview_image_url?: string | null
  thumbnail_url?: string | null
  last_exported_at?: string | null
  last_downloaded_at?: string | null
  last_shared_at?: string | null
  last_printed_at?: string | null
  last_export_format?: FlyerExportFormat | string | null
  export_count?: number | null
}

export function looksLikeFlyerUuid(value: string) {
  return UUID_REGEX.test(value)
}

function isBrowser() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined"
}

function safeParse<T>(value: string | null): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

function flyerZonesStorageKey(flyerId: string) {
  return `${FLYER_ZONES_STORAGE_PREFIX}${flyerId}`
}

function flyerMetadataStorageKey(flyerId: string) {
  return `${FLYER_METADATA_STORAGE_PREFIX}${flyerId}`
}

function normalizeStatus(value: string | null | undefined): FlyerHistoryStatus {
  const status = value?.toLowerCase()
  if (status === "saved") return "saved"
  if (status === "downloaded") return "downloaded"
  if (status === "shared") return "shared"
  if (status === "printed") return "printed"
  return "unfinished"
}

function titleFromZones(zones: FlyerZones | null, fallback?: string | null) {
  return zones?.hero?.headline?.trim() || fallback?.trim() || "Untitled flyer"
}

function templateSlugFromZones(zones: FlyerZones | null, fallback?: string | null) {
  return zones?.templateSlug ?? fallback ?? null
}

function previewFromZones(zones: FlyerZones | null, templateSlug?: string | null) {
  return zones?.hero?.backgroundImage ?? (templateSlug ? getTemplateBySlug(templateSlug)?.preview_image_url ?? null : null)
}

function readLocalProductStates(flyerId: string) {
  if (!isBrowser()) return []
  return safeParse<ProductState[]>(localStorage.getItem(`shelfsnap_flyer_product_states_v1:${flyerId}`)) ?? []
}

function readLocalFlyerMetadata(flyerId: string): LocalFlyerMetadata | null {
  if (!isBrowser()) return null
  return safeParse<LocalFlyerMetadata>(localStorage.getItem(flyerMetadataStorageKey(flyerId)))
}

function writeLocalFlyerMetadata(flyerId: string, metadata: LocalFlyerMetadata) {
  if (!isBrowser()) return false
  localStorage.setItem(flyerMetadataStorageKey(flyerId), JSON.stringify(metadata))
  window.dispatchEvent(new CustomEvent("shelfsnap:flyer-history-changed", { detail: { flyerId } }))
  return true
}

export function writeLocalFlyerDraftMetadata(
  flyerId: string,
  zones: FlyerZones,
  status: FlyerHistoryStatus = "unfinished",
  title?: string | null
) {
  const existing = readLocalFlyerMetadata(flyerId)
  const now = new Date().toISOString()
  const templateSlug = templateSlugFromZones(zones, existing?.template_slug)
  const template = templateSlug ? getTemplateBySlug(templateSlug) : null
  const preview = previewFromZones(zones, templateSlug)

  return writeLocalFlyerMetadata(flyerId, {
    ...existing,
    id: flyerId,
    title: title?.trim() || titleFromZones(zones, existing?.title ?? template?.name),
    status: normalizeStatus(status),
    created_at: existing?.created_at ?? now,
    updated_at: now,
    template_slug: templateSlug,
    template_name: existing?.template_name ?? template?.name ?? null,
    language: zones.language ?? existing?.language ?? template?.language ?? "en",
    preview_image_url: preview,
    thumbnail_url: existing?.thumbnail_url ?? preview,
  })
}

function localMetadataFromZones(flyerId: string, zones: FlyerZones | null, metadata: LocalFlyerMetadata | null): FlyerListItem {
  const templateSlug = templateSlugFromZones(zones, metadata?.template_slug)
  const template = templateSlug ? getTemplateBySlug(templateSlug) : null
  const preview = metadata?.preview_image_url ?? metadata?.thumbnail_url ?? previewFromZones(zones, templateSlug)
  const localProductStates = readLocalProductStates(flyerId)
  const productStatesCount = localProductStates.length || zones?.productGrid?.productIds?.filter(Boolean).length || 0

  return {
    id: flyerId,
    title: metadata?.title ?? titleFromZones(zones, template?.name),
    status: normalizeStatus(metadata?.status),
    created_at: metadata?.created_at ?? null,
    updated_at: metadata?.updated_at ?? metadata?.created_at ?? null,
    template_id: null,
    template_name: metadata?.template_name ?? template?.name ?? null,
    template_slug: templateSlug,
    language: metadata?.language ?? zones?.language ?? template?.language ?? "en",
    preview_image_url: preview,
    thumbnail_url: metadata?.thumbnail_url ?? preview,
    png_url: null,
    pdf_url: null,
    last_export_format: metadata?.last_export_format ?? null,
    last_exported_at: metadata?.last_exported_at ?? null,
    last_downloaded_at: metadata?.last_downloaded_at ?? null,
    last_shared_at: metadata?.last_shared_at ?? null,
    last_printed_at: metadata?.last_printed_at ?? null,
    export_count: metadata?.export_count ?? null,
    source: "local",
    product_states_count: productStatesCount,
    diagnostics: {
      source: "local_draft",
      flyer_id: flyerId,
      template_slug: templateSlug,
      product_states_count: productStatesCount,
      status: normalizeStatus(metadata?.status),
      last_downloaded_at: metadata?.last_downloaded_at ?? null,
      updated_at: metadata?.updated_at ?? metadata?.created_at ?? null,
      local_draft_key: flyerZonesStorageKey(flyerId),
    },
  }
}

function listLocalFlyerDrafts(): FlyerListItem[] {
  if (!isBrowser()) return []

  const drafts: FlyerListItem[] = []
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index)
    if (!key?.startsWith(FLYER_ZONES_STORAGE_PREFIX)) continue

    const flyerId = key.slice(FLYER_ZONES_STORAGE_PREFIX.length)
    const zones = safeParse<FlyerZones>(localStorage.getItem(key))
    const metadata = readLocalFlyerMetadata(flyerId)
    drafts.push(localMetadataFromZones(flyerId, zones, metadata))
  }

  return drafts.sort((a, b) => {
    const aTime = new Date(a.updated_at ?? a.created_at ?? 0).getTime()
    const bTime = new Date(b.updated_at ?? b.created_at ?? 0).getTime()
    return bTime - aTime
  })
}

async function getCurrentStoreId(): Promise<string | null> {
  try {
    const supabase = getBrowserSupabase()
    if (!supabase) return null

    const auth = supabase.auth as typeof supabase.auth & {
      getSession?: () => Promise<{ data: { session?: { user?: { id: string } | null } | null } }>
    }
    const user =
      typeof auth.getSession === "function"
        ? (await auth.getSession()).data.session?.user
        : (await supabase.auth.getUser()).data.user
    if (!user) return null

    const { data: store } = await supabase
      .from("stores")
      .select("id")
      .eq("owner_id", user.id)
      .maybeSingle()

    return store?.id ?? null
  } catch {
    return null
  }
}

export async function saveFlyerToSupabase(
  flyerId: string,
  zones: FlyerZones,
  productStates: ProductState[],
  options: FlyerSaveOptions = {}
): Promise<boolean> {
  writeLocalFlyerDraftMetadata(flyerId, zones, "unfinished", options.title)
  if (!looksLikeFlyerUuid(flyerId)) return false

  const supabase = getBrowserSupabase()
  if (!supabase) return false

  const payload = flyerSnapshotPayload(zones, productStates, "saved", new Date().toISOString(), {
    title: options.title,
  })
  const { error } = await supabase
    .from("flyers")
    .update(payload)
    .eq("id", flyerId)

  if (error) return false

  if (options.createVersion) {
    try {
      await supabase
        .from("flyer_versions")
        .insert({
          flyer_id: flyerId,
          snapshot: payload,
        })
    } catch {
      // Version snapshots should not make an already-saved flyer look unsaved.
    }
  }

  return true
}

export async function loadFlyerFromSupabase(flyerId: string): Promise<{
  zones: FlyerZones
  productStates: ProductState[]
  title: string | null
  updated_at: string | null
} | null> {
  if (!looksLikeFlyerUuid(flyerId)) return null

  const supabase = getBrowserSupabase()
  if (!supabase) return null

  const { data, error } = await supabase
    .from("flyers")
    .select("product_states, zones, language, title, updated_at, templates(slug, name, preview_image_url)")
    .eq("id", flyerId)
    .maybeSingle()

  if (error || !data) return null

  const row = data as {
    product_states?: ProductState[] | null
    zones?: FlyerZones | null
    language?: Lang | string | null
    title?: string | null
    updated_at?: string | null
    templates?: { slug?: string | null; name?: string | null; preview_image_url?: string | null } | null
  }
  const productStates = (row.product_states ?? []) as ProductState[]
  const templateSlug = row.zones?.templateSlug ?? row.templates?.slug ?? null
  const template = templateSlug ? getTemplateBySlug(templateSlug) : null
  const baseZones = row.zones?.productGrid ? row.zones : template ? (JSON.parse(JSON.stringify(template.defaultZones)) as FlyerZones) : row.zones
  if (!baseZones?.productGrid) return null
  const productIds = productStates.map((state) => state.productId)
  const zones = {
    ...baseZones,
    language: (row.language as Lang | undefined) ?? baseZones.language ?? template?.language ?? "en",
    templateSlug: templateSlug ?? baseZones.templateSlug,
    productGrid: {
      ...baseZones.productGrid,
      productIds: productIds.length ? productIds : baseZones.productGrid.productIds ?? [],
      productCount: productIds.length || baseZones.productGrid.productCount || 0,
    },
  }

  return {
    zones,
    productStates,
    title: row.title ?? null,
    updated_at: row.updated_at ?? null,
  }
}

export interface FlyerListItem {
  id: string
  title: string | null
  status: string | null
  created_at: string | null
  updated_at: string | null
  template_id: string | null
  template_name: string | null
  template_slug: string | null
  language: Lang | string | null
  preview_image_url: string | null
  thumbnail_url: string | null
  png_url?: string | null
  pdf_url?: string | null
  last_exported_at?: string | null
  last_downloaded_at: string | null
  last_shared_at: string | null
  last_printed_at?: string | null
  last_export_format: string | null
  export_count?: number | null
  source: "remote" | "local"
  product_states_count?: number
  diagnostics?: {
    source: "server" | "local_draft" | "merged"
    flyer_id: string
    template_slug: string | null
    product_states_count: number
    status: string | null
    last_downloaded_at: string | null
    updated_at: string | null
    local_draft_key: string | null
  }
}

interface FlyerListRow {
  id: string
  title: string | null
  status: string | null
  created_at: string | null
  updated_at: string | null
  template_id: string | null
  language?: Lang | string | null
  header_image_url?: string | null
  png_url?: string | null
  pdf_url?: string | null
  last_exported_at?: string | null
  last_downloaded_at?: string | null
  last_shared_at?: string | null
  last_printed_at?: string | null
  last_export_format?: string | null
  export_count?: number | null
  product_states?: ProductState[] | null
  zones?: FlyerZones | null
  templates: { name: string | null; slug: string | null; preview_image_url?: string | null } | null
}

function remoteRowToListItem(row: FlyerListRow, local?: FlyerListItem): FlyerListItem {
  const templateSlug = row.templates?.slug ?? local?.template_slug ?? null
  const template = templateSlug ? getTemplateBySlug(templateSlug) : null
  const preview = row.templates?.preview_image_url ?? row.header_image_url ?? local?.preview_image_url ?? template?.preview_image_url ?? null
  const localUpdated = local?.updated_at ? new Date(local.updated_at).getTime() : 0
  const remoteUpdated = row.updated_at ? new Date(row.updated_at).getTime() : 0
  const localIsNewer = localUpdated > remoteUpdated
  const productStatesCount = Array.isArray(row.product_states) ? row.product_states.length : 0

  return {
    id: row.id,
    title: localIsNewer ? local?.title ?? row.title ?? template?.name ?? "Untitled flyer" : row.title ?? local?.title ?? template?.name ?? "Untitled flyer",
    status: normalizeStatus(row.status),
    created_at: row.created_at,
    updated_at: localIsNewer ? local?.updated_at ?? null : row.updated_at ?? row.created_at,
    template_id: row.template_id,
    template_name: row.templates?.name ?? local?.template_name ?? template?.name ?? null,
    template_slug: templateSlug,
    language: row.language ?? local?.language ?? row.zones?.language ?? template?.language ?? "en",
    preview_image_url: preview,
    thumbnail_url: preview,
    png_url: row.png_url ?? null,
    pdf_url: row.pdf_url ?? null,
    last_export_format: row.last_export_format ?? null,
    last_exported_at: row.last_exported_at ?? null,
    last_downloaded_at: row.last_downloaded_at ?? null,
    last_shared_at: row.last_shared_at ?? null,
    last_printed_at: row.last_printed_at ?? null,
    export_count: typeof row.export_count === "number" ? row.export_count : null,
    source: "remote",
    product_states_count: productStatesCount,
    diagnostics: {
      source: local ? "merged" : "server",
      flyer_id: row.id,
      template_slug: templateSlug,
      product_states_count: productStatesCount,
      status: normalizeStatus(row.status),
      last_downloaded_at: row.last_downloaded_at ?? null,
      updated_at: row.updated_at ?? row.created_at,
      local_draft_key: local ? flyerZonesStorageKey(row.id) : null,
    },
  }
}

// Cap the My Flyers list so a store with a large history never loads an unbounded payload
// (each row carries heavy zones/product_states JSONB). Most-recent first. Full "Load more"
// pagination is a follow-up; this bounds the worst case for scale.
const FLYER_LIST_LIMIT = 200

export async function listUserFlyers(): Promise<FlyerListItem[]> {
  const localDrafts = listLocalFlyerDrafts()
  try {
    const supabase = getBrowserSupabase()
    if (!supabase) return localDrafts

    const storeId = await getCurrentStoreId()
    if (!storeId) return localDrafts

    const fullResult = await supabase
      .from("flyers")
      .select("id, title, status, created_at, updated_at, template_id, language, header_image_url, png_url, pdf_url, product_states, last_exported_at, last_downloaded_at, last_shared_at, last_printed_at, last_export_format, export_count, zones, templates(name, slug, preview_image_url)")
      .eq("store_id", storeId)
      .limit(FLYER_LIST_LIMIT)
      .order("updated_at", { ascending: false })

    let data: unknown = fullResult.data
    let error = fullResult.error

    if (error) {
      const fallbackResult = await supabase
        .from("flyers")
        .select("id, title, status, created_at, updated_at, template_id, language, header_image_url, png_url, pdf_url, zones, templates(name, slug, preview_image_url)")
        .eq("store_id", storeId)
        .limit(FLYER_LIST_LIMIT)
        .order("updated_at", { ascending: false })
      data = fallbackResult.data
      error = fallbackResult.error
    }

    if (error) return localDrafts

    const rows = (data ?? []) as unknown as FlyerListRow[]
    const localById = new Map(localDrafts.map((flyer) => [flyer.id, flyer]))
    const remoteFlyers = rows.map((row) => remoteRowToListItem(row, localById.get(row.id)))
    const remoteIds = new Set(remoteFlyers.map((flyer) => flyer.id))
    const localOnly = localDrafts.filter((flyer) => !remoteIds.has(flyer.id))

    return [...remoteFlyers, ...localOnly]
  } catch {
    return localDrafts
  }
}

function flyerSnapshotPayload(
  zones: FlyerZones,
  productStates: ProductState[],
  status: FlyerHistoryStatus | "draft",
  now = new Date().toISOString(),
  options: { title?: string | null } = {}
) {
  return {
    title: options.title?.trim() || zones.hero?.headline || "Untitled Flyer",
    product_states: productStates,
    grid_layout: zones.productGrid?.grid_layout ?? null,
    zones: zones as unknown as Record<string, unknown>,
    header_image_url: zones.hero?.backgroundImage ?? null,
    language: zones.language ?? "en",
    copy_overrides: zones.copyOverrides ?? {},
    status,
    updated_at: now,
  }
}

function localExportMetadata(flyerId: string, options: { action: FlyerExportAction; format: FlyerExportFormat }) {
  if (!isBrowser()) return false
  const zones = safeParse<FlyerZones>(localStorage.getItem(flyerZonesStorageKey(flyerId)))
  const existing = readLocalFlyerMetadata(flyerId)
  const now = new Date().toISOString()
  const templateSlug = templateSlugFromZones(zones, existing?.template_slug)
  const template = templateSlug ? getTemplateBySlug(templateSlug) : null
  const preview = existing?.preview_image_url ?? previewFromZones(zones, templateSlug)
  const status = options.action === "shared" ? "shared" : options.action === "printed" ? "printed" : "downloaded"

  return writeLocalFlyerMetadata(flyerId, {
    ...existing,
    id: flyerId,
    title: existing?.title ?? titleFromZones(zones, template?.name),
    status,
    created_at: existing?.created_at ?? now,
    updated_at: now,
    template_slug: templateSlug,
    template_name: existing?.template_name ?? template?.name ?? null,
    language: existing?.language ?? zones?.language ?? template?.language ?? "en",
    preview_image_url: preview,
    thumbnail_url: existing?.thumbnail_url ?? preview,
    last_export_format: options.format,
    last_exported_at: now,
    last_downloaded_at: options.action === "downloaded" ? now : existing?.last_downloaded_at ?? null,
    last_shared_at: options.action === "shared" ? now : existing?.last_shared_at ?? null,
    last_printed_at: options.action === "printed" ? now : existing?.last_printed_at ?? null,
    export_count: (existing?.export_count ?? 0) + 1,
  })
}

export async function recordFlyerExportMetadata(
  flyerId: string | null | undefined,
  options: FlyerExportMetadataOptions
) {
  if (!flyerId) return false

  const localRecorded = localExportMetadata(flyerId, options)
  if (!looksLikeFlyerUuid(flyerId)) return localRecorded

  const supabase = getBrowserSupabase()
  if (!supabase) return localRecorded

  const now = new Date().toISOString()
  const status = options.action === "shared" ? "shared" : options.action === "printed" ? "printed" : "downloaded"
  const payload: Record<string, unknown> = {
    status,
    last_export_format: options.format,
    last_exported_at: now,
    updated_at: now,
  }
  const snapshotPayload = options.snapshot
    ? flyerSnapshotPayload(options.snapshot.zones, options.snapshot.productStates, status, now)
    : {}
  if (options.action === "downloaded") payload.last_downloaded_at = now
  if (options.action === "shared") payload.last_shared_at = now
  if (options.action === "printed") payload.last_printed_at = now

  const { error } = await supabase.from("flyers").update({ ...snapshotPayload, ...payload }).eq("id", flyerId)
  if (!error) {
    await updateOptionalExportColumns(supabase, flyerId, options)
    return true
  }

  await supabase
    .from("flyers")
    .update({ status, updated_at: now })
    .eq("id", flyerId)

  return false
}

async function updateOptionalExportColumns(
  supabase: NonNullable<ReturnType<typeof getBrowserSupabase>>,
  flyerId: string,
  options: FlyerExportMetadataOptions
) {
  const query = supabase.from("flyers")
  if (typeof query.select !== "function") return
  const { data, error } = await query.select("export_count").eq("id", flyerId).maybeSingle()
  if (error || typeof data?.export_count !== "number") return

  const updateQuery = supabase.from("flyers")
  if (typeof updateQuery.update !== "function") return
  await updateQuery
    .update({
      export_count: data.export_count + 1,
      last_export_type: options.action,
    })
    .eq("id", flyerId)
}
