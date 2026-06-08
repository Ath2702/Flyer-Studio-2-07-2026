"use client"

import { useEffect, useMemo, useState } from "react"
import Fuse from "fuse.js"
import { Package } from "lucide-react"

import { Button } from "@/components/ui/button"
import { imageBank } from "@/lib/sample-data"
import type { ImageBankItem, Product } from "@/lib/types"

interface ImageMatchReviewProps {
  products: Product[]
  onConfirm: (productId: string, imageUrl: string, sourceName: string) => void
}

function suggestionsFor(product: Product) {
  const fuse = new Fuse(imageBank, {
    includeScore: true,
    ignoreLocation: true,
    threshold: 0.48,
    keys: ["display_name", "canonical_name", "aliases", "variants.name"],
  })

  return fuse.search(product.name).slice(0, 3).map((result) => ({
    item: result.item as ImageBankItem,
    score: Number((1 - (result.score ?? 1)).toFixed(2)),
  }))
}

function SuggestionImage({ src, alt }: { src: string; alt: string }) {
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

export function ImageMatchReview({ products, onConfirm }: ImageMatchReviewProps) {
  const queue = useMemo(() => products.filter((product) => !product.image_url), [products])

  if (!queue.length) {
    return (
      <div className="rounded-[8px] border bg-green-50 p-4 text-sm font-semibold text-green-800">
        All products have images assigned.
      </div>
    )
  }

  return (
    <div className="grid gap-4">
      {queue.map((product) => {
        const suggestions = suggestionsFor(product)

        return (
          <div key={product.id} className="rounded-[8px] border bg-background p-4">
            <div className="mb-3 font-black">{product.name}</div>
            <div className="grid gap-3 sm:grid-cols-3">
              {suggestions.map(({ item, score }) => (
                <button
                  key={item.canonical_name}
                  type="button"
                  className="rounded-[8px] border p-2 text-left transition hover:border-primary hover:bg-primary/5"
                  onClick={() => onConfirm(product.id, item.image_url, item.display_name)}
                >
                  <SuggestionImage src={item.image_url} alt={item.display_name} />
                  <div className="mt-2 text-xs font-black">{item.display_name}</div>
                  <div className="text-xs text-muted-foreground">Score {Math.round(score * 100)}%</div>
                </button>
              ))}
            </div>
            <Button className="mt-3" size="sm" onClick={() => suggestions[0] && onConfirm(product.id, suggestions[0].item.image_url, suggestions[0].item.display_name)}>
              Confirm best match
            </Button>
          </div>
        )
      })}
    </div>
  )
}
