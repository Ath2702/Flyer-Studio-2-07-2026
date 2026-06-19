import { existsSync } from "node:fs"
import path from "node:path"

import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import dotenv from "dotenv"

export const E2E_PRODUCTION_REFUSAL_MESSAGE =
  "E2E tests require a test Supabase project. Refusing to run on production."

type E2EEnvShape = {
  NEXT_PUBLIC_SUPABASE_URL?: string
  NEXT_PUBLIC_SUPABASE_ANON_KEY?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  NEXT_PUBLIC_APP_URL?: string
  E2E_DATABASE_SAFETY_ACK?: string
  E2E_SUPABASE_PROJECT_REF?: string
  PRODUCTION_SUPABASE_URL?: string
  NEXT_PUBLIC_PRODUCTION_SUPABASE_URL?: string
}

export type E2EEnvironment = {
  supabaseUrl: string
  anonKey: string
  serviceRoleKey: string
  appUrl: string
  envPath: string
}

export class E2EEnvironmentError extends Error {
  constructor(message = E2E_PRODUCTION_REFUSAL_MESSAGE) {
    super(message)
    this.name = "E2EEnvironmentError"
  }
}

function fail(detail?: string): never {
  throw new E2EEnvironmentError(
    detail ? `${E2E_PRODUCTION_REFUSAL_MESSAGE}\n${detail}` : E2E_PRODUCTION_REFUSAL_MESSAGE
  )
}

function normalizeUrl(value: string) {
  try {
    const url = new URL(value)
    return `${url.protocol}//${url.host}`.toLowerCase()
  } catch {
    return value.trim().toLowerCase().replace(/\/+$/, "")
  }
}

export function looksLikeProductionSupabaseUrl(urlValue: string | undefined, env: E2EEnvShape = {}) {
  if (!urlValue) return true

  let url: URL
  try {
    url = new URL(urlValue)
  } catch {
    return true
  }

  const host = url.hostname.toLowerCase()
  const explicitProductionUrls = [
    env.PRODUCTION_SUPABASE_URL,
    env.NEXT_PUBLIC_PRODUCTION_SUPABASE_URL,
  ].filter((value): value is string => Boolean(value?.trim()))

  if (explicitProductionUrls.some((candidate) => normalizeUrl(candidate) === normalizeUrl(urlValue))) {
    return true
  }

  if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
    return false
  }

  if (/(^|[-.])(prod|production|live)([-.]|$)/i.test(host)) {
    return true
  }

  if (env.E2E_DATABASE_SAFETY_ACK !== "test-only") {
    return true
  }

  const expectedProjectRef = env.E2E_SUPABASE_PROJECT_REF?.trim().toLowerCase()
  if (expectedProjectRef && host.endsWith(".supabase.co") && !host.startsWith(`${expectedProjectRef}.`)) {
    return true
  }

  return false
}

export function validateE2EEnvironment(env: E2EEnvShape, envPath = path.join(process.cwd(), ".env.test")): E2EEnvironment {
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim()

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    fail("Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY in .env.test.")
  }

  const placeholderPattern = /^(replace-with-|your-|test-|placeholder)/i
  if (placeholderPattern.test(anonKey) || placeholderPattern.test(serviceRoleKey)) {
    fail("Replace placeholder Supabase keys in .env.test with keys from the dedicated test project.")
  }

  if (looksLikeProductionSupabaseUrl(supabaseUrl, env)) {
    fail("Set E2E_DATABASE_SAFETY_ACK=test-only and point NEXT_PUBLIC_SUPABASE_URL at local Supabase or a dedicated test project.")
  }

  return {
    supabaseUrl,
    anonKey,
    serviceRoleKey,
    appUrl: env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3010",
    envPath,
  }
}

export function loadE2EEnvironment(envPath = path.join(process.cwd(), ".env.test")) {
  if (!existsSync(envPath)) {
    fail(`Missing ${envPath}. Create it from .env.test.example and use a test Supabase project.`)
  }

  const result = dotenv.config({ path: envPath, override: true })
  if (result.error) {
    fail(`Could not load ${envPath}: ${result.error.message}`)
  }

  return validateE2EEnvironment(process.env as E2EEnvShape, envPath)
}

export function createSupabaseAdminClient(env = loadE2EEnvironment()) {
  return createClient(env.supabaseUrl, env.serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      headers: {
        "x-application-name": "alphenta-e2e-admin",
      },
    },
  })
}

export function createSupabaseUserClient(accessToken: string, env = loadE2EEnvironment()) {
  return createClient(env.supabaseUrl, env.anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "x-application-name": "alphenta-e2e-user",
      },
    },
  })
}

async function throwIfError<T>(result: { data: T | null; error: { message: string } | null }, context: string) {
  if (result.error) throw new Error(`${context}: ${result.error.message}`)
  return result.data
}

export async function readTableRows<T = Record<string, unknown>>(
  supabase: SupabaseClient,
  table: string,
  select = "*"
) {
  const result = await supabase.from(table).select(select)
  return (await throwIfError(result, `Read ${table}`)) as T[]
}

export async function readRowsByPrefix<T = Record<string, unknown>>(
  supabase: SupabaseClient,
  table: string,
  column: string,
  prefix: string,
  select = "*"
) {
  const result = await supabase.from(table).select(select).ilike(column, `${prefix}%`)
  return (await throwIfError(result, `Read ${table} by ${column} prefix`)) as T[]
}

export async function createConfirmedTestUser(
  supabase: SupabaseClient,
  input: {
    email: string
    password: string
    storeName: string
    whatsappNumber?: string
    address?: string
    primaryColor?: string
    accentColor?: string
  }
) {
  const created = await supabase.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { store_name: input.storeName },
  })

  if (created.error || !created.data.user) {
    throw new Error(`Create auth user: ${created.error?.message ?? "No user returned"}`)
  }

  const storeResult = await supabase
    .from("stores")
    .insert({
      owner_id: created.data.user.id,
      name: input.storeName,
      whatsapp_number: input.whatsappNumber ?? "+91 9876543210",
      address: input.address ?? "E2E Test Market Road",
      currency: "INR",
      price_code: "MRP",
      default_paper_size: "A4",
      default_language: "en",
      brand_primary_color: input.primaryColor ?? "#ED1648",
      brand_accent_color: input.accentColor ?? "#FFD700",
      plan: "pro",
      credits_used: 0,
    })
    .select("*")
    .single()

  const store = await throwIfError(storeResult, "Create store")
  return { user: created.data.user, store: store as Record<string, unknown> }
}

export async function getStoreByOwnerId<T = Record<string, unknown>>(supabase: SupabaseClient, ownerId: string) {
  const result = await supabase.from("stores").select("*").eq("owner_id", ownerId).maybeSingle()
  return (await throwIfError(result, "Read store by owner")) as T | null
}

export async function upsertProductsForStore(
  supabase: SupabaseClient,
  storeId: string,
  products: Array<{
    name: string
    sku: string
    sale_price: number
    regular_price: number
    category: string
    unit: string
    image_url?: string | null
  }>
) {
  const result = await supabase
    .from("products")
    .upsert(
      products.map((product) => ({
        store_id: storeId,
        name: product.name,
        sku: product.sku,
        sale_price: product.sale_price,
        regular_price: product.regular_price,
        category: product.category,
        unit: product.unit,
        image_url: product.image_url ?? null,
        image_source: product.image_url ? "e2e" : null,
      })),
      { onConflict: "store_id,sku" }
    )
    .select("*")

  return (await throwIfError(result, "Upsert products")) as Record<string, unknown>[]
}

export async function readUsageLogs(supabase: SupabaseClient, storeId: string, action?: string) {
  let query = supabase.from("usage_log").select("*").eq("store_id", storeId)
  if (action) query = query.eq("action", action)
  const result = await query.order("created_at", { ascending: false })
  return (await throwIfError(result, "Read usage logs")) as Record<string, unknown>[]
}

async function selectIdsByPrefix(
  supabase: SupabaseClient,
  table: string,
  column: string,
  prefix: string,
  select: string
) {
  const result = await supabase.from(table).select(select).ilike(column, `${prefix}%`)
  if (result.error) return []
  return (result.data ?? []) as unknown as Array<Record<string, unknown>>
}

async function deleteIn(supabase: SupabaseClient, table: string, column: string, values: string[]) {
  const unique = Array.from(new Set(values.filter(Boolean)))
  if (!unique.length) return
  const result = await supabase.from(table).delete().in(column, unique)
  if (result.error) throw new Error(`Delete ${table}: ${result.error.message}`)
}

async function deleteAuthUsers(supabase: SupabaseClient, ownerIds: string[], emails: string[] = [], prefix?: string) {
  const ids = new Set(ownerIds.filter(Boolean))
  const exactEmails = new Set(emails.map((email) => email.toLowerCase()))
  const prefixNeedle = prefix?.toLowerCase().replace(/[^a-z0-9]+/g, ".")

  if (exactEmails.size || prefixNeedle) {
    for (let page = 1; page <= 10; page += 1) {
      const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 })
      if (error) throw new Error(`List auth users: ${error.message}`)
      for (const user of data.users) {
        const email = user.email?.toLowerCase() ?? ""
        if (exactEmails.has(email) || (prefixNeedle && email.includes(prefixNeedle))) {
          ids.add(user.id)
        }
      }
      if (data.users.length < 1000) break
    }
  }

  for (const id of Array.from(ids)) {
    const { error } = await supabase.auth.admin.deleteUser(id)
    if (error && !/User not found/i.test(error.message)) {
      throw new Error(`Delete auth user ${id}: ${error.message}`)
    }
  }
}

export async function cleanupE2EData(
  supabase: SupabaseClient,
  prefix: string,
  options: { emails?: string[]; deleteAuthUsers?: boolean } = {}
) {
  const storesByName = await selectIdsByPrefix(supabase, "stores", "name", prefix, "id, owner_id")
  const productsByName = await selectIdsByPrefix(supabase, "products", "name", prefix, "id, store_id")
  const basketsByName = await selectIdsByPrefix(supabase, "baskets", "name", prefix, "id, store_id")
  const flyersByTitle = await selectIdsByPrefix(supabase, "flyers", "title", prefix, "id, store_id")

  const storeIds = [
    ...storesByName.map((row) => row.id),
    ...productsByName.map((row) => row.store_id),
    ...basketsByName.map((row) => row.store_id),
    ...flyersByTitle.map((row) => row.store_id),
  ].filter((value): value is string => typeof value === "string")

  const storeRows = storeIds.length
    ? ((await supabase.from("stores").select("id, owner_id").in("id", Array.from(new Set(storeIds)))).data ?? [])
    : storesByName
  const ownerIds = storeRows
    .map((row) => (row as Record<string, unknown>).owner_id)
    .filter((value): value is string => typeof value === "string")

  const basketRows = storeIds.length
    ? ((await supabase.from("baskets").select("id").in("store_id", Array.from(new Set(storeIds)))).data ?? [])
    : basketsByName
  const basketIds = [
    ...basketRows.map((row) => (row as Record<string, unknown>).id),
    ...basketsByName.map((row) => row.id),
  ].filter((value): value is string => typeof value === "string")

  const flyerRows = storeIds.length
    ? ((await supabase.from("flyers").select("id").in("store_id", Array.from(new Set(storeIds)))).data ?? [])
    : flyersByTitle
  const flyerIds = [
    ...flyerRows.map((row) => (row as Record<string, unknown>).id),
    ...flyersByTitle.map((row) => row.id),
  ].filter((value): value is string => typeof value === "string")

  await deleteIn(supabase, "usage_log", "store_id", storeIds)
  await deleteIn(supabase, "flyer_versions", "flyer_id", flyerIds)
  await deleteIn(supabase, "flyers", "id", flyerIds)
  await deleteIn(supabase, "basket_items", "basket_id", basketIds)
  await deleteIn(supabase, "baskets", "id", basketIds)
  await deleteIn(supabase, "products", "store_id", storeIds)
  await deleteIn(supabase, "my_library_images", "store_id", storeIds)
  await deleteIn(supabase, "stores", "id", storeIds)

  if (options.deleteAuthUsers !== false) {
    await deleteAuthUsers(supabase, ownerIds, options.emails, prefix)
  }
}

export function parseSupabaseStoragePublicUrl(publicUrl: string) {
  const marker = "/storage/v1/object/public/"
  const index = publicUrl.indexOf(marker)
  if (index === -1) return null
  const rest = publicUrl.slice(index + marker.length)
  const [bucket, ...objectParts] = rest.split("/")
  const objectPath = objectParts.join("/")
  if (!bucket || !objectPath) return null
  return { bucket: decodeURIComponent(bucket), path: decodeURIComponent(objectPath) }
}

export async function storageObjectExists(supabase: SupabaseClient, publicUrl: string) {
  const parsed = parseSupabaseStoragePublicUrl(publicUrl)
  if (!parsed) return false
  const { data, error } = await supabase.storage.from(parsed.bucket).download(parsed.path)
  return !error && Boolean(data)
}
