import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"

export async function POST(request: Request) {
  const apiKey = process.env.REMOVE_BG_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: "REMOVE_BG_API_KEY not configured" }, { status: 501 })
  }

  const formData = await request.formData()
  const file = formData.get("image") as File | null
  if (!file) {
    return NextResponse.json({ error: "Image file is required" }, { status: 400 })
  }

  const bgFormData = new FormData()
  bgFormData.append("image_file", file)
  bgFormData.append("size", "auto")

  const bgRes = await fetch("https://api.remove.bg/v1.0/removebg", {
    method: "POST",
    headers: { "X-Api-Key": apiKey },
    body: bgFormData,
  })

  if (!bgRes.ok) {
    const text = await bgRes.text()
    return NextResponse.json({ error: `remove.bg error: ${text}` }, { status: 502 })
  }

  const buffer = await bgRes.arrayBuffer()
  const filename = `rmbg_${Date.now()}.png`

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data: upload, error: uploadError } = await supabase.storage
    .from("store-uploads")
    .upload(`rmbg/${filename}`, buffer, { contentType: "image/png", upsert: false })

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 })
  }

  const { data: urlData } = supabase.storage.from("store-uploads").getPublicUrl(upload.path)

  return NextResponse.json({ url: urlData.publicUrl })
}
