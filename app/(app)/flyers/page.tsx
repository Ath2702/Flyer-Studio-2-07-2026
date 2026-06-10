"use client"

import Link from "next/link"
import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { listUserFlyers, type FlyerListItem } from "@/lib/flyer-db"

const STATUS_TONES: Record<string, string> = {
  draft: "bg-amber-100 text-amber-900",
  published: "bg-emerald-100 text-emerald-900",
  archived: "bg-zinc-200 text-zinc-700",
}

function formatDate(value: string | null) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
}

export default function FlyersPage() {
  const [flyers, setFlyers] = useState<FlyerListItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    listUserFlyers()
      .then(setFlyers)
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return <div className="p-2 text-sm text-muted-foreground">Loading your flyers...</div>
  }

  if (!flyers.length) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-2xl font-black">No flyers yet</h1>
        <p className="mt-2 text-sm text-muted-foreground">Pick a template to create your first flyer.</p>
        <Button className="mt-6">
          <Link href="/templates">Browse Templates</Link>
        </Button>
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-black">My Flyers</h1>
        <Button variant="outline">
          <Link href="/templates">New flyer</Link>
        </Button>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {flyers.map((flyer) => {
          const title = flyer.title?.trim() || "Untitled flyer"
          const status = (flyer.status ?? "draft").toLowerCase()
          const tone = STATUS_TONES[status] ?? STATUS_TONES.draft
          const created = formatDate(flyer.created_at)

          return (
            <Card key={flyer.id} className="overflow-hidden">
              <CardContent className="p-0">
                <Link href={`/studio/${flyer.id}`} className="block">
                  <div className="relative aspect-video bg-gradient-to-br from-black to-[#ff3038] p-4 text-white">
                    <span className={`absolute right-3 top-3 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${tone}`}>
                      {status}
                    </span>
                    <div className="flex h-full flex-col justify-end">
                      <div className="line-clamp-3 text-lg font-black leading-tight">{title}</div>
                      {flyer.template_name ? (
                        <div className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-white/70">
                          {flyer.template_name}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </Link>
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{title}</div>
                    {created ? <div className="text-xs text-muted-foreground">{created}</div> : null}
                  </div>
                  <Button size="sm">
                    <Link href={`/studio/${flyer.id}`}>Open</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
