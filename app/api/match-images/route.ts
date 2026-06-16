import { NextResponse } from "next/server"

import { matchImageBank } from "@/lib/matching"
import { imageBank } from "@/lib/sample-data"
import { getServerSupabase } from "@/lib/supabase/server"

// Pure in-memory matching (no paid call/secrets), but still require auth and bound the
// payload so an anonymous caller can't spam large arrays.
const MAX_ITEMS = 500

function isDevPreview() {
  return process.env.NEXT_PUBLIC_DEV_PREVIEW === "1"
}

export async function POST(request: Request) {
  if (!isDevPreview()) {
    const supabase = await getServerSupabase()
    if (!supabase) return NextResponse.json({ error: "Supabase not configured" }, { status: 500 })
    const { data: userResult } = await supabase.auth.getUser()
    if (!userResult.user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  }

  const body = (await request.json().catch(() => null)) as Array<{ name: string; sku?: string }> | null
  if (!Array.isArray(body)) {
    return NextResponse.json({ error: "Expected an array of products" }, { status: 400 })
  }

  const items = body
    .filter((entry): entry is { name: string; sku?: string } => Boolean(entry) && typeof entry.name === "string")
    .slice(0, MAX_ITEMS)

  return NextResponse.json(matchImageBank(items, imageBank))
}
