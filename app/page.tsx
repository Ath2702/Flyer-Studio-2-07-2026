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
          <Link href="/" className="flex items-center gap-3 transition-transform hover:scale-105">
            <svg viewBox="0 0 32 36" className="size-10 text-white" fill="none" aria-hidden>
              <path d="M4 3 L20 3 L28 11 L28 25 L20 33 L4 33 Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
              <path d="M20 3 L28 11 L20 11 Z" fill="#ED1648" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
              <path d="M28 25 L20 33 L20 25 Z" fill="#ED1648" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
            </svg>
            <span className="text-xl font-black tracking-[0.04em] text-white">
              FLYER <span className="text-primary">STUDIYO</span>
            </span>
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
            <h1 className="text-4xl font-black leading-[1.05] sm:text-5xl lg:text-6xl animate-in fade-in slide-in-from-bottom-6 duration-700 delay-300 fill-mode-both drop-shadow-sm">
              Create highly engaging flyers in just <span className="text-primary">5 minutes</span>
            </h1>
            <p className="mt-6 max-w-2xl text-lg font-medium text-white/80 sm:text-xl animate-in fade-in slide-in-from-bottom-6 duration-700 delay-500 fill-mode-both leading-relaxed">
              WhatsApp-ready and print-ready flyers for kirana stores, hypermarkets, and grocery chains — with real product images, reusable templates, prices, and your store branding.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-700 fill-mode-both">
              <Link href="/login" className="rounded-full bg-primary px-8 py-3.5 text-sm font-black text-primary-foreground shadow-lg shadow-primary/25 transition-all duration-300 hover:scale-105 hover:bg-primary/90 hover:shadow-primary/40">
                Start free — no credit card
              </Link>
              <Link href="/templates" className="rounded-full bg-emerald-500 px-8 py-3.5 text-sm font-black text-white shadow-lg shadow-emerald-500/25 transition-all duration-300 hover:scale-105 hover:bg-emerald-600 hover:shadow-emerald-500/40">
                Browse templates
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
