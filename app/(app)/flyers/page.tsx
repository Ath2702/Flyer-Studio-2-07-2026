"use client"

import Link from "next/link"
import { useEffect, useMemo, useState, type ReactNode } from "react"
import { Download, FileText, Pencil } from "lucide-react"
import { motion, AnimatePresence } from "motion/react"

import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { listUserFlyers, type FlyerListItem } from "@/lib/flyer-db"
import { cn } from "@/lib/utils"

const STATUS_TONES: Record<string, string> = {
  unfinished: "bg-amber-100 text-amber-900",
  saved: "bg-sky-100 text-sky-900",
  downloaded: "bg-emerald-100 text-emerald-900",
  shared: "bg-violet-100 text-violet-900",
  printed: "bg-zinc-900 text-white",
}

const STATUS_LABELS: Record<string, string> = {
  draft: "Unfinished",
  unfinished: "Unfinished",
  saved: "Saved",
  downloaded: "Downloaded",
  shared: "Shared",
  printed: "Printed",
  published: "Saved",
}

const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  mr: "Marathi",
  hi: "Hindi",
}

const SHOW_DEV_DIAGNOSTICS = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEV_PREVIEW === "1"

type FlyerFilter = "all" | "keep-editing" | "saved" | "downloaded"

const FLYER_FILTERS: Array<{ id: FlyerFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "keep-editing", label: "Keep Editing" },
  { id: "saved", label: "Saved" },
  { id: "downloaded", label: "Downloaded" },
]

function statusKey(value: string | null) {
  const normalized = value?.toLowerCase() ?? "unfinished"
  if (normalized === "draft" || normalized === "published") return normalized === "published" ? "saved" : "unfinished"
  return STATUS_LABELS[normalized] ? normalized : "unfinished"
}

function statusLabel(value: string | null) {
  return STATUS_LABELS[value?.toLowerCase() ?? ""] ?? "Unfinished"
}

function formatDateTime(value: string | null) {
  if (!value) return "Not saved yet"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Not saved yet"
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
}

function exported(flyer: FlyerListItem) {
  return Boolean(
    flyer.last_export_format ||
      flyer.last_exported_at ||
      flyer.last_downloaded_at ||
      flyer.last_shared_at ||
      flyer.last_printed_at ||
      (typeof flyer.export_count === "number" && flyer.export_count > 0) ||
      flyer.png_url ||
      flyer.pdf_url ||
      ["downloaded", "shared", "printed"].includes((flyer.status ?? "").toLowerCase())
  )
}

function keepEditing(flyer: FlyerListItem) {
  if (exported(flyer)) return false
  const status = (flyer.status ?? "").toLowerCase()
  return (
    flyer.source === "local" ||
    ["", "draft", "unfinished", "saved", "saved-local", "saved locally"].includes(status) ||
    !flyer.last_downloaded_at
  )
}

function saved(flyer: FlyerListItem) {
  const status = (flyer.status ?? "").toLowerCase()
  return (
    ["saved", "published", "downloaded", "shared", "printed"].includes(status) ||
    flyer.source === "local" ||
    (flyer.product_states_count ?? 0) > 0
  )
}

function filterFlyers(flyers: FlyerListItem[], filter: FlyerFilter) {
  if (filter === "keep-editing") return flyers.filter(keepEditing)
  if (filter === "saved") return flyers.filter(saved)
  if (filter === "downloaded") return flyers.filter(exported)
  return flyers
}

function emptyFilterMessage(filter: FlyerFilter) {
  if (filter === "keep-editing") return "No unfinished flyers"
  if (filter === "saved") return "No saved flyers yet"
  if (filter === "downloaded") return "No downloaded flyers yet"
  return "No flyers yet"
}

function FlyerThumbnail({ flyer, title }: { flyer: FlyerListItem; title: string }) {
  const image = flyer.thumbnail_url ?? flyer.preview_image_url
  if (!image) {
    return (
      <div className="flex aspect-video items-center justify-center bg-gradient-to-br from-zinc-950 via-[#ED1648] to-[#FFCD00] text-white">
        <FileText className="size-10" aria-hidden />
      </div>
    )
  }

  return (
    <div className="aspect-video overflow-hidden bg-muted">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt={`${title} preview`} className="h-full w-full object-cover" loading="lazy" decoding="async" />
    </div>
  )
}

function FlyerCard({ flyer }: { flyer: FlyerListItem }) {
  const title = flyer.title?.trim() || "Untitled flyer"
  const status = statusKey(flyer.status)
  const isExported = exported(flyer)
  const updatedAt = flyer.updated_at ?? flyer.created_at
  const language = flyer.language ? LANGUAGE_LABELS[String(flyer.language)] ?? String(flyer.language).toUpperCase() : null
  const diagnostics = flyer.diagnostics

  return (
    <Card
      className="group overflow-hidden rounded-lg transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/5 border-border/50 bg-card"
      data-flyer-source={SHOW_DEV_DIAGNOSTICS ? diagnostics?.source ?? flyer.source : undefined}
      data-flyer-id={SHOW_DEV_DIAGNOSTICS ? flyer.id : undefined}
      data-template-slug={SHOW_DEV_DIAGNOSTICS ? flyer.template_slug ?? undefined : undefined}
      data-product-states-count={SHOW_DEV_DIAGNOSTICS ? diagnostics?.product_states_count ?? flyer.product_states_count ?? 0 : undefined}
      data-flyer-status={SHOW_DEV_DIAGNOSTICS ? flyer.status ?? undefined : undefined}
      data-last-downloaded-at={SHOW_DEV_DIAGNOSTICS ? flyer.last_downloaded_at ?? undefined : undefined}
      data-updated-at={SHOW_DEV_DIAGNOSTICS ? flyer.updated_at ?? undefined : undefined}
      data-local-draft-key={SHOW_DEV_DIAGNOSTICS ? diagnostics?.local_draft_key ?? undefined : undefined}
    >
      <CardContent className="p-0">
        <Link href={`/studio/${flyer.id}`} aria-label={`Open ${title} in editor`} className="block">
          <div className="relative">
            <FlyerThumbnail flyer={flyer} title={title} />
            <span
              data-testid={`flyer-status-${flyer.id}`}
              className={cn(
                "absolute right-3 top-3 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wide shadow-sm",
                STATUS_TONES[status] ?? STATUS_TONES.unfinished
              )}
            >
              {statusLabel(flyer.status)}
            </span>
          </div>
        </Link>
        <div className="grid gap-3 p-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-black">{title}</h2>
            <div className="mt-1 grid gap-0.5 text-xs text-muted-foreground">
              <span>Last edited {formatDateTime(updatedAt)}</span>
              {flyer.template_name ? <span>Template: {flyer.template_name}</span> : null}
              {language ? <span>Language: {language}</span> : null}
              {flyer.source === "local" ? <span className="font-semibold text-sky-700">Saved locally</span> : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/studio/${flyer.id}`} aria-label={`Edit ${title}`} className={cn(buttonVariants({ size: "sm" }), "flex-1")}>
              <Pencil className="size-4" aria-hidden /> Edit
            </Link>
            {isExported ? (
              <Link
                href={`/studio/${flyer.id}`}
                aria-label={`Download again ${title}`}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "flex-1")}
              >
                <Download className="size-4" aria-hidden /> Download again
              </Link>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function FlyersPage() {
  const [flyers, setFlyers] = useState<FlyerListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [activeFilter, setActiveFilter] = useState<FlyerFilter>("all")

  useEffect(() => {
    let cancelled = false

    function load() {
      setLoading(true)
      listUserFlyers()
        .then((nextFlyers) => {
          if (!cancelled) setFlyers(nextFlyers)
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }

    load()
    window.addEventListener("shelfsnap:flyer-history-changed", load)
    return () => {
      cancelled = true
      window.removeEventListener("shelfsnap:flyer-history-changed", load)
    }
  }, [])

  const filterCounts = useMemo(
    () => ({
      all: flyers.length,
      "keep-editing": filterFlyers(flyers, "keep-editing").length,
      saved: filterFlyers(flyers, "saved").length,
      downloaded: filterFlyers(flyers, "downloaded").length,
    }),
    [flyers]
  )
  const filteredFlyers = useMemo(() => filterFlyers(flyers, activeFilter), [activeFilter, flyers])

  if (loading) {
    return (
      <div className="space-y-6">
        <FlyersHeader />
        <div className="p-2 text-sm text-muted-foreground">Loading your flyers...</div>
      </div>
    )
  }

  if (!flyers.length) {
    return (
      <div className="space-y-6">
        <FlyersHeader>
          <FlyerFilterTabs activeFilter={activeFilter} counts={filterCounts} onChange={setActiveFilter} />
        </FlyersHeader>
        <div className="mx-auto grid max-w-lg place-items-center gap-4 py-16 text-center animate-in fade-in zoom-in-95 duration-500">
          <div className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary shadow-inner">
            <FileText className="size-8" aria-hidden />
          </div>
          <div>
            <h2 className="text-2xl font-black">No flyers yet</h2>
            <p className="mt-2 text-sm text-muted-foreground">Pick a template or use AI Lab to create your first flyer.</p>
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Link href="/templates" className={cn(buttonVariants({ variant: "default" }), "transition-all hover:scale-105 hover:shadow-md")}>
              Browse Templates
            </Link>
            <Link href="/ai-lab" className={cn(buttonVariants({ variant: "outline" }), "transition-all hover:scale-105")}>
              Open AI Lab
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <FlyersHeader showNewFlyer>
        <FlyerFilterTabs activeFilter={activeFilter} counts={filterCounts} onChange={setActiveFilter} />
      </FlyersHeader>
      {filteredFlyers.length ? (
        <motion.div
          key={activeFilter}
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          initial="hidden"
          animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.07 } } }}
        >
          <AnimatePresence mode="popLayout">
            {filteredFlyers.map((flyer) => (
              <motion.div
                key={flyer.id}
                variants={{
                  hidden: { opacity: 0, y: 18, scale: 0.97 },
                  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.33, ease: [0.22, 1, 0.36, 1] } },
                }}
                exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.2 } }}
                layout
              >
                <FlyerCard flyer={flyer} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        <FilteredEmptyState message={emptyFilterMessage(activeFilter)} />
      )}
    </div>
  )
}

function FlyerFilterTabs({
  activeFilter,
  counts,
  onChange,
}: {
  activeFilter: FlyerFilter
  counts: Record<FlyerFilter, number>
  onChange: (filter: FlyerFilter) => void
}) {
  return (
    <div className="mt-4 flex flex-wrap gap-2" aria-label="My Flyers filters">
      {FLYER_FILTERS.map((filter) => {
        const active = activeFilter === filter.id
        return (
          <button
            key={filter.id}
            type="button"
            className={cn(
              "relative rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors duration-200 ease-out z-10",
              active
                ? "border-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-primary"
            )}
            aria-pressed={active}
            onClick={() => onChange(filter.id)}
          >
            {active && (
              <motion.span
                layoutId="flyer-filter-pill"
                className="absolute inset-0 rounded-full bg-primary shadow-md -z-10"
                transition={{ type: "spring", stiffness: 380, damping: 36 }}
              />
            )}
            <span className="relative z-10">
              {filter.label} <span className={cn("ml-1 opacity-70", active ? "text-primary-foreground" : "")}>{counts[filter.id]}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

function FilteredEmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-dashed bg-white p-8 text-center">
      <p className="text-sm font-bold text-muted-foreground">{message}</p>
    </div>
  )
}

function FlyersHeader({ showNewFlyer = false, children }: { showNewFlyer?: boolean; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-500">
      <div className="min-w-0">
        <h1 className="text-3xl font-black tracking-tight">My Flyers</h1>
        <p className="text-sm text-muted-foreground mt-1">Reopen drafts, saved flyers, and exported designs from one workspace.</p>
        {children}
      </div>
      {showNewFlyer ? (
        <Link href="/templates" className={cn(buttonVariants({ variant: "outline" }), "transition-all hover:scale-105 hover:shadow-sm")}>
          New flyer
        </Link>
      ) : null}
    </div>
  )
}
