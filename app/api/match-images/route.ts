import { NextResponse } from "next/server"
import { imageBank } from "@/lib/sample-data"
import { matchImageBank } from "@/lib/matching"

export async function POST(request: Request) {
  const body = (await request.json()) as Array<{ name: string; sku?: string }>
  return NextResponse.json(matchImageBank(body, imageBank))
}
