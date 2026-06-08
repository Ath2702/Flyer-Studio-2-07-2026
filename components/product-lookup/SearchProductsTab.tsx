"use client"

import { useEffect, useMemo, useState } from "react"
import Fuse from "fuse.js"
import { Package, Search } from "lucide-react"

import { Input } from "@/components/ui/input"
import type { ImageBankItem } from "@/lib/types"

interface SearchProductsTabProps {
  imageBank: ImageBankItem[]
  onPick: (imageUrl: string, name: string) => void
}

function ResultImage({ src, alt }: { src: string; alt: string }) {
  const isInlineImage = src.startsWith("data:")
  const [loaded, setLoaded] = useState(isInlineImage)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setLoaded(isInlineImage)
    setFailed(false)
  }, [isInlineImage, src])

  if (failed) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-[8px] bg-muted text-muted-foreground">
        <Package className="size-8 opacity-45" aria-hidden />
      </div>
    )
  }

  return (
    <div className="relative aspect-square w-full rounded-[8px] bg-muted">
      {!loaded ? <div className="absolute inset-0 animate-pulse rounded-[8px] bg-gradient-to-br from-muted to-muted/50" /> : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        onError={() => {
          setFailed(true)
          setLoaded(true)
        }}
        className={`h-full w-full rounded-[8px] object-contain transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
      />
    </div>
  )
}

export function SearchProductsTab({ imageBank, onPick }: SearchProductsTabProps) {
  const [query, setQuery] = useState("")
  const fuse = useMemo(
    () =>
      new Fuse(imageBank, {
        keys: ["canonical_name", "display_name", "aliases", "variants.name"],
        threshold: 0.36,
        ignoreLocation: true,
      }),
    [imageBank]
  )

  const results = useMemo(() => {
    if (!query.trim()) return imageBank
    return fuse.search(query).map((result) => result.item)
  }, [fuse, imageBank, query])

  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-2 rounded-[8px] border bg-background px-3">
        <Search className="size-4 text-muted-foreground" aria-hidden />
        <Input
          className="border-0 shadow-none focus-visible:ring-0"
          placeholder="Search image bank..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
        <span>{results.length} results found</span>
        <span>All {results.length} results loaded</span>
      </div>
      <div className="grid max-h-[50vh] grid-cols-2 gap-3 overflow-auto sm:grid-cols-4 md:grid-cols-5">
        {results.map((item) => (
          <button
            key={item.canonical_name}
            type="button"
            className="rounded-[8px] border p-2 text-center transition hover:border-primary hover:bg-primary/5"
            onClick={() => onPick(item.image_url, item.display_name)}
          >
            <ResultImage src={item.image_url} alt={item.display_name} />
            <div className="mt-2 line-clamp-2 text-xs font-semibold">{item.display_name}</div>
          </button>
        ))}
      </div>
    </div>
  )
}
