import Image from "next/image"
import Link from "next/link"

import { FlyingFlyerHero } from "@/components/landing/FlyingFlyerHero"
import { APP_BRAND } from "@/lib/brand"
import { getHeroImageUrl } from "@/lib/sample-images"

const heroImage = getHeroImageUrl()

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-black text-white selection:bg-primary selection:text-primary-foreground">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={heroImage} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80 mix-blend-overlay transition-transform duration-[10s] ease-out hover:scale-105" />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent" />
      <div className="relative z-10 flex min-h-screen flex-col">
        <nav className="flex items-center justify-between px-6 py-5 sm:px-10 animate-in fade-in slide-in-from-top-8 duration-700">
          <Link href="/" className="flex items-center gap-2 transition-transform hover:scale-105">
            <Image src={APP_BRAND.logoSrc} alt={APP_BRAND.logoAlt} width={220} height={74} className="h-12 w-48 object-contain drop-shadow-md" priority />
            <span className="sr-only">{APP_BRAND.name}</span>
          </Link>
          <Link href="/login" className="rounded-full border border-white/20 bg-black/20 backdrop-blur-md px-6 py-2.5 text-sm font-semibold transition-all duration-300 hover:bg-white hover:text-black hover:shadow-lg">
            Sign in
          </Link>
        </nav>

        <section className="relative flex flex-1 items-end px-6 pb-20 pt-20 sm:px-10 lg:pb-32">
          <FlyingFlyerHero />
          <div className="relative z-10 max-w-4xl lg:max-w-2xl">
            <p className="mb-4 text-sm font-black uppercase tracking-widest text-primary animate-in fade-in slide-in-from-bottom-4 duration-700 delay-150 fill-mode-both">{APP_BRAND.subtitle}</p>
            <h1 className="text-5xl font-black leading-tight sm:text-7xl lg:text-8xl animate-in fade-in slide-in-from-bottom-6 duration-700 delay-300 fill-mode-both drop-shadow-sm">{APP_BRAND.name}</h1>
            <p className="mt-6 max-w-2xl text-lg font-medium text-white/80 sm:text-xl animate-in fade-in slide-in-from-bottom-6 duration-700 delay-500 fill-mode-both leading-relaxed">
              Turn supermarket products into WhatsApp-ready offer flyers in minutes — with real product images, reusable templates, prices, and store branding.
            </p>
            <div className="mt-10 flex flex-wrap gap-4 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-700 fill-mode-both">
              <Link href="/templates" className="rounded-full bg-primary px-8 py-3.5 text-sm font-black text-primary-foreground shadow-lg shadow-primary/25 transition-all duration-300 hover:scale-105 hover:bg-primary/90 hover:shadow-primary/40">
                Open templates
              </Link>
              <Link href="/login" className="rounded-full bg-white px-8 py-3.5 text-sm font-black text-slate-950 transition-all duration-300 hover:scale-105 hover:bg-slate-100 hover:shadow-xl">
                Start free
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
