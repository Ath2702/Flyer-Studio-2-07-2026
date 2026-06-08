import Image from "next/image"
import Link from "next/link"

import { APP_BRAND } from "@/lib/brand"
import { getHeroImageUrl } from "@/lib/sample-images"

const heroImage = getHeroImageUrl()

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-black text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={heroImage} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-black/55" />
      <div className="relative z-10 flex min-h-screen flex-col">
        <nav className="flex items-center justify-between px-6 py-5 sm:px-10">
          <Link href="/" className="flex items-center gap-2">
            <Image src={APP_BRAND.logoSrc} alt={APP_BRAND.logoAlt} width={220} height={74} className="h-12 w-48 object-contain" priority />
            <span className="sr-only">{APP_BRAND.name}</span>
          </Link>
          <Link href="/login" className="rounded-[8px] border border-white/35 px-4 py-2 text-sm font-semibold hover:bg-white/10">
            Sign in
          </Link>
        </nav>

        <section className="flex flex-1 items-end px-6 pb-16 pt-20 sm:px-10 lg:pb-24">
          <div className="max-w-3xl">
            <p className="mb-4 text-sm font-black uppercase text-white/75">{APP_BRAND.subtitle}</p>
            <h1 className="text-5xl font-black leading-none sm:text-6xl lg:text-7xl">{APP_BRAND.name}</h1>
            <p className="mt-5 max-w-xl text-lg font-medium text-white/80 sm:text-xl">
              Build WhatsApp-ready and print-ready grocery offers with real product images, reusable templates, and fast local uploads.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/templates" className="rounded-[8px] bg-[#ED1648] px-5 py-3 text-sm font-black text-white shadow-lg shadow-black/25 hover:bg-[#d3123e]">
                Open templates
              </Link>
              <Link href="/login" className="rounded-[8px] bg-white px-5 py-3 text-sm font-black text-slate-950 hover:bg-white/90">
                Start demo
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
