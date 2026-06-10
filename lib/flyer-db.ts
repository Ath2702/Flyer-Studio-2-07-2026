import { getBrowserSupabase } from "@/lib/supabase/client"
import type { FlyerZones, ProductState } from "@/lib/types"

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function looksLikeFlyerUuid(value: string) {
  return UUID_REGEX.test(value)
}

async function getCurrentStoreId(): Promise<string | null> {
  const supabase = getBrowserSupabase()
  if (!supabase) return null

  const { data: userResult } = await supabase.auth.getUser()
  const user = userResult.user
  if (!user) return null

  const { data: store } = await supabase
    .from("stores")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle()

  return store?.id ?? null
}

export async function saveFlyerToSupabase(
  flyerId: string,
  zones: FlyerZones,
  productStates: ProductState[]
): Promise<boolean> {
  if (!looksLikeFlyerUuid(flyerId)) return false

  const supabase = getBrowserSupabase()
  if (!supabase) return false

  const { error } = await supabase
    .from("flyers")
    .update({
      title: zones.hero?.headline ?? "Untitled Flyer",
      product_states: productStates,
      zones: zones as unknown as Record<string, unknown>,
      language: zones.language ?? "en",
      updated_at: new Date().toISOString(),
    })
    .eq("id", flyerId)

  return !error
}

export async function loadFlyerFromSupabase(flyerId: string): Promise<{
  zones: FlyerZones
  productStates: ProductState[]
  title: string | null
} | null> {
  if (!looksLikeFlyerUuid(flyerId)) return null

  const supabase = getBrowserSupabase()
  if (!supabase) return null

  const { data, error } = await supabase
    .from("flyers")
    .select("product_states, zones, language, title")
    .eq("id", flyerId)
    .maybeSingle()

  if (error || !data) return null

  const zones = (data.zones ?? {}) as unknown as FlyerZones
  const productStates = (data.product_states ?? []) as ProductState[]

  return {
    zones,
    productStates,
    title: (data.title as string | null) ?? null,
  }
}

export interface FlyerListItem {
  id: string
  title: string | null
  status: string | null
  created_at: string | null
  template_id: string | null
  template_name: string | null
  template_slug: string | null
}

interface FlyerListRow {
  id: string
  title: string | null
  status: string | null
  created_at: string | null
  template_id: string | null
  templates: { name: string | null; slug: string | null } | null
}

export async function listUserFlyers(): Promise<FlyerListItem[]> {
  const supabase = getBrowserSupabase()
  if (!supabase) return []

  const storeId = await getCurrentStoreId()
  if (!storeId) return []

  const { data } = await supabase
    .from("flyers")
    .select("id, title, status, created_at, template_id, templates(name, slug)")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false })

  const rows = (data ?? []) as unknown as FlyerListRow[]

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    status: row.status,
    created_at: row.created_at,
    template_id: row.template_id,
    template_name: row.templates?.name ?? null,
    template_slug: row.templates?.slug ?? null,
  }))
}
