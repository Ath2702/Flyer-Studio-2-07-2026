"use client"

import { useEffect, useMemo, useState } from "react"
import type { CSSProperties } from "react"

import { getProductImageUrl } from "@/lib/sample-images"
import { cn } from "@/lib/utils"

interface SafeProductImageProps {
  src?: string | null
  alt: string
  fallbackName?: string
  className?: string
  style?: CSSProperties
}

export function SafeProductImage({ src, alt, fallbackName, className, style }: SafeProductImageProps) {
  const fallbackKey = (fallbackName || alt || "grocery product").trim() || "grocery product"
  const fallback = useMemo(() => getProductImageUrl(fallbackKey), [fallbackKey])
  const [imageSrc, setImageSrc] = useState(src?.trim() || fallback)

  useEffect(() => {
    setImageSrc(src?.trim() || fallback)
  }, [fallback, src])

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={imageSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      crossOrigin="anonymous"
      className={cn("h-full w-full object-contain", className)}
      style={style}
      onError={() => {
        if (imageSrc !== fallback) {
          setImageSrc(fallback)
        }
      }}
    />
  )
}
