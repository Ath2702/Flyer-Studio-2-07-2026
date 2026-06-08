import { NextResponse } from "next/server"

export async function POST(request: Request) {
  const apiKey = process.env.REMOVE_BG_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: "REMOVE_BG_API_KEY is not configured" }, { status: 501 })
  }

  const formData = await request.formData()
  const file = formData.get("image")
  if (!file) {
    return NextResponse.json({ error: "Image file is required" }, { status: 400 })
  }

  return NextResponse.json({ error: "remove.bg upload storage is configured in Supabase deployment step" }, { status: 501 })
}
