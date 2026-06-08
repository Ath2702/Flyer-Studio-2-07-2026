import { NextResponse } from "next/server"

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const body = (await request.json()) as { png_base64?: string }
  if (!body.png_base64) {
    return NextResponse.json({ error: "png_base64 is required" }, { status: 400 })
  }

  return NextResponse.json({
    flyer_id: params.id,
    png_url: body.png_base64,
    pdf_url: null
  })
}
