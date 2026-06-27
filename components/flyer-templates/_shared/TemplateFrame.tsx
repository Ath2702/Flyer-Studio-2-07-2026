"use client"

import { useEffect, useState } from "react"
import Image from "next/image"

import { DateContainer } from "@/components/studio/DateContainer"
import { getPaperDimensions } from "@/lib/flyer"
import { getTemplateBySlug } from "@/lib/sample-templates"
import { resolveHeroFallbackUrl } from "@/lib/template-assets"
import { cn } from "@/lib/utils"
import type { ProductState } from "@/lib/types"
import { EditableRegion } from "./EditableRegion"
import { ProductCard } from "./ProductCard"
import type { FlyerTemplateProps } from "./types"

interface TemplateFrameProps extends FlyerTemplateProps {
  headline: string
  subhead: string
  hook: string
  slots: number
  gridClass: string
  headerClassName: string
  bodyClassName?: string
  accentShape?: "festival" | "burst" | "sky" | "fish" | "neon" | "combo" | "clean"
}

function shape(shape?: TemplateFrameProps["accentShape"]) {
  if (!shape || shape === "clean") return null
  const common = "pointer-events-none absolute opacity-40"
  if (shape === "festival") {
    return <div className={`${common} right-8 top-8 h-24 w-24 rotate-45 rounded-[8px] border-8 border-yellow-300`} />
  }
  if (shape === "burst") {
    return <div className={`${common} right-10 top-10 h-32 w-32 rounded-full bg-yellow-300`} />
  }
  if (shape === "sky") {
    return <div className={`${common} right-8 top-8 h-20 w-48 rounded-full bg-white`} />
  }
  if (shape === "fish") {
    return <div className={`${common} right-10 top-12 h-16 w-32 rounded-[50%] bg-cyan-100`} />
  }
  if (shape === "neon") {
    return <div className={`${common} right-8 top-8 h-28 w-28 rounded-[8px] border-4 border-orange-300 shadow-[0_0_35px_rgba(251,146,60,.8)]`} />
  }
  return <div className={`${common} right-10 top-10 h-28 w-28 rounded-full border-[18px] border-red-400`} />
}

function productSlots(productStates: ProductState[], slots: number) {
  return Array.from({ length: slots }, (_, index) => productStates[index])
}

export function TemplateFrame({
  store,
  productStates,
  flyer,
  currency,
  onTextEdit,
  onProductCardAction,
  headline,
  subhead,
  hook,
  slots,
  gridClass,
  headerClassName,
  bodyClassName,
  accentShape,
}: TemplateFrameProps) {
  const dimensions = getPaperDimensions(flyer.paper_size)
  const template = getTemplateBySlug(flyer.template_slug)
  const initialHeaderImage = flyer.header_image_url ?? template?.hero_image_url ?? null
  const [headerImage, setHeaderImage] = useState(initialHeaderImage)
  const title = flyer.editable_text_overrides.title ?? template?.title ?? flyer.title ?? headline
  const offerHook = flyer.editable_text_overrides.hook ?? hook
  const subtitle = flyer.editable_text_overrides.subhead ?? template?.subtitle ?? subhead
  const heroFallbackUrl = resolveHeroFallbackUrl(template?.hero_source)

  useEffect(() => {
    setHeaderImage(initialHeaderImage)
  }, [initialHeaderImage])

  function handleHeaderImageError() {
    if (heroFallbackUrl && headerImage !== heroFallbackUrl) {
      console.error(`Missing local hero image for ${template?.slug ?? flyer.template_slug}; falling back to Pollinations.`)
      setHeaderImage(heroFallbackUrl)
      return
    }

    setHeaderImage(null)
  }

  return (
    <div
      id="flyer-canvas"
      className="relative isolate flex overflow-hidden bg-white text-slate-950 shadow-2xl"
      style={{ width: dimensions.width, height: dimensions.height }}
    >
      <div className="flex min-h-0 w-full flex-col">
        <header
          className={cn("relative min-h-[190px] overflow-hidden px-10 py-8 text-white", headerClassName)}
          style={{
            backgroundColor: flyer.header_background_color ?? flyer.primary_color,
          }}
        >
          {headerImage ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={headerImage} alt="" className="absolute inset-0 h-full w-full object-cover" onError={handleHeaderImageError} />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-black/20" />
            </>
          ) : null}
          {shape(accentShape)}
          <div className="relative z-10 flex items-start justify-between gap-6">
            <div className="max-w-[70%]">
              <EditableRegion
                regionId="title"
                value={title}
                onTextEdit={onTextEdit}
                className="block border-b-2 border-dashed border-white/50 text-5xl font-black uppercase leading-[.95]"
              />
              <EditableRegion
                regionId="subhead"
                value={subtitle}
                onTextEdit={onTextEdit}
                className="mt-3 block max-w-[520px] border-b border-dashed border-white/50 text-lg font-semibold text-white/90"
              />
            </div>
            {store.show_logo && store.logo_url ? (
              <div className="flex max-w-[180px] flex-col items-end gap-2 text-right">
                {/* Store logos can be user-provided external URLs outside configured image domains. */}
                <Image src={store.logo_url} alt={store.name} width={160} height={64} className="max-h-16 w-auto rounded-[8px] object-contain" unoptimized />
                <div className="text-sm font-bold">{store.name}</div>
              </div>
            ) : (
              <div className="text-right">
                <div className="text-xl font-black">{store.name}</div>
                {store.tagline ? <div className="mt-1 text-xs font-semibold text-white/80">{store.tagline}</div> : null}
              </div>
            )}
          </div>
          <div className="relative z-10 mt-6 inline-flex rounded-full bg-white px-5 py-2 text-xl font-black uppercase text-slate-950 shadow-lg">
            <EditableRegion regionId="hook" value={offerHook} onTextEdit={onTextEdit} className="border-b border-dashed border-slate-400" />
          </div>
        </header>

        <main className={cn("min-h-0 flex-1 p-7", bodyClassName)}>
          <div className={cn("grid h-full gap-4", gridClass)}>
            {productSlots(productStates, slots).map((state, index) =>
              state ? (
                <ProductCard
                  key={`${state.productId}-${index}`}
                  state={state}
                  currency={currency}
                  priceTextColor={flyer.price_text_color}
                  mrpTextColor={flyer.mrp_text_color}
                  priceHue={flyer.price_container_hue}
                  mrpHue={flyer.mrp_container_hue}
                  globalPriceSize={flyer.pricing_container_size_pct}
                  nameFontSize={flyer.product_name_font_size_pct}
                  compact={slots > 8}
                  onAction={onProductCardAction}
                />
              ) : (
                <button
                  key={`empty-${index}`}
                  className="rounded-[8px] border-2 border-dashed border-slate-300 bg-slate-50 text-sm font-semibold text-slate-500"
                  onClick={() => onProductCardAction?.(`empty-${index}`, "swap")}
                >
                  Empty slot
                </button>
              )
            )}
          </div>
        </main>

        <footer className="flex items-center justify-between gap-4 bg-slate-950 px-8 py-4 text-xs font-semibold text-white">
          <div className="min-w-0">
            <div className="truncate text-sm font-black">{store.name}</div>
            <div className="truncate text-white/75">
              {[store.address, store.city, store.pincode].filter(Boolean).join(", ")}
            </div>
          </div>
          {flyer.show_date_container ? (
            <DateContainer validFrom={flyer.valid_from} validTo={flyer.valid_to} className="flex shrink-0 items-center gap-2 rounded-full px-3 py-1" />
          ) : null}
          <div className="text-right text-white/75">
            <div>{store.whatsapp_number}</div>
            <div className="max-w-[300px]">{store.disclaimer || "*While stocks last. Images for illustration only."}</div>
          </div>
        </footer>
      </div>
    </div>
  )
}
