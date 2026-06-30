"use client"

import { useEffect, useState } from "react"

type HealthPayload = {
  appVersion: string
  sentry: { configured: boolean; enabled: boolean }
  supabase: { ok: boolean; error: string | null }
  checkedAt: string
}

function statusLabel(ok: boolean) {
  return ok ? "OK" : "Needs attention"
}

function statusClass(ok: boolean) {
  return ok ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-amber-200"
}

export function StatusClient() {
  const [health, setHealth] = useState<HealthPayload | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch("/api/health", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("health request failed")
        return response.json() as Promise<HealthPayload>
      })
      .then((data) => {
        if (!cancelled) setHealth(data)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const sentryOk = Boolean(health?.sentry.configured)
  const supabaseOk = Boolean(health?.supabase.ok)

  return (
    <main className="min-h-screen bg-background px-6 py-10 text-foreground">
      <div className="mx-auto grid w-full max-w-3xl gap-6">
        <header className="grid gap-2">
          <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Flyer Studiyo</p>
          <h1 className="text-3xl font-black">Status</h1>
          <p className="text-sm text-muted-foreground">
            Version {health?.appVersion ?? "checking"} · {health?.checkedAt ? new Date(health.checkedAt).toLocaleString() : "checking now"}
          </p>
        </header>

        {failed ? (
          <div className="rounded-[8px] border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
            Health check unavailable.
          </div>
        ) : null}

        <section className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-[8px] border border-border bg-card p-5">
            <div className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ring-1 ${statusClass(supabaseOk)}`}>
              {health ? statusLabel(supabaseOk) : "Checking"}
            </div>
            <h2 className="mt-4 text-lg font-bold">Supabase</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {health?.supabase.error ?? "RPC reachability check"}
            </p>
          </div>

          <div className="rounded-[8px] border border-border bg-card p-5">
            <div className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ring-1 ${statusClass(sentryOk)}`}>
              {health ? statusLabel(sentryOk) : "Checking"}
            </div>
            <h2 className="mt-4 text-lg font-bold">Sentry</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {health?.sentry.enabled ? "Enabled for production" : health?.sentry.configured ? "Configured; enabled in production" : "DSN not configured"}
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}
