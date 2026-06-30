import { cn } from "@/lib/utils";

function BrandLockup({ centered = false }: { centered?: boolean }) {
  return (
    <div className={cn("flex items-center gap-3", centered && "justify-center")}>
      {/* Flyer mark — sheet outline with two folded corners on the right, both filled red. */}
      <svg viewBox="0 0 32 36" className="size-12 text-white" fill="none" aria-hidden>
        <path d="M4 3 L20 3 L28 11 L28 25 L20 33 L4 33 Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M20 3 L28 11 L20 11 Z" fill="#ED1648" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M28 25 L20 33 L20 25 Z" fill="#ED1648" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
      <div className="leading-none">
        <div className="text-2xl font-black tracking-[0.04em] text-white">
          FLYER <span className="text-primary">STUDIYO</span>
        </div>
        <div className="mt-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-white/55">Supermarket flyer studio</div>
      </div>
    </div>
  );
}

function FlyerCard({ className, src, alt }: { className?: string; src: string; alt: string }) {
  return (
    <div className={cn("absolute w-48 rounded-xl bg-white p-1.5 shadow-2xl shadow-black/50 ring-1 ring-white/15", className)}>
      <div className="aspect-[3/4] overflow-hidden rounded-lg bg-slate-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className="h-full w-full object-cover object-top" loading="lazy" />
      </div>
    </div>
  );
}

export function AuthShowcase() {
  return (
    <>
      <aside className="relative hidden min-h-screen overflow-hidden bg-[radial-gradient(ellipse_at_top_left,rgba(237,22,72,0.35),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(177,15,55,0.25),transparent_50%),linear-gradient(160deg,#08060a_0%,#1a0a10_45%,#2d0810_100%)] p-12 text-white lg:flex lg:flex-col">
        {/* Subtle dotted grid texture */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.6) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />
        {/* Diagonal red accent stripe */}
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background: "linear-gradient(115deg, transparent 38%, rgba(237,22,72,0.18) 50%, transparent 62%)",
          }}
        />
        {/* Top-right glow blob */}
        <div className="pointer-events-none absolute -right-32 -top-32 size-96 rounded-full bg-primary/30 blur-3xl" />

        {/* Brand */}
        <div className="relative z-10">
          <BrandLockup />
        </div>

        {/* Headline */}
        <div className="relative z-10 mt-16 max-w-xl">
          <h1 className="font-black text-4xl leading-[1.05] xl:text-5xl">
            Flyers your customers <span className="text-primary">will actually open.</span>
          </h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-white/80">
            WhatsApp-ready and print-ready supermarket flyers in under 5 minutes — built for kirana stores, hypermarkets, and grocery chains.
          </p>
        </div>

        {/* Floating real flyer thumbnails (baked WebPs from scripts/build-template-thumbnails.mjs) */}
        <div className="relative z-10 mt-10 min-h-[340px] flex-1">
          <FlyerCard
            className="bottom-16 left-2 rotate-[-7deg] animate-in fade-in slide-in-from-left-4 duration-700"
            src="/templates/thumbs/cooking-oil-ghee-value-sale.webp"
            alt="Cooking oil & ghee value sale flyer"
          />
          <FlyerCard
            className="bottom-44 left-44 rotate-[2deg] animate-in fade-in slide-in-from-bottom-4 duration-700 delay-150 fill-mode-both"
            src="/templates/thumbs/daily-staples-stock-up-sale.webp"
            alt="Daily staples stock-up sale flyer"
          />
          <FlyerCard
            className="bottom-2 right-2 rotate-[9deg] animate-in fade-in slide-in-from-right-4 duration-700 delay-300 fill-mode-both"
            src="/templates/thumbs/cleaning-home-clean-confidence.webp"
            alt="Cleaning & home care flyer"
          />
        </div>

        {/* Testimonial with red accent bar */}
        <div className="relative z-10 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm">
          <div className="flex gap-4">
            <div className="h-auto w-1 shrink-0 rounded-full bg-primary" />
            <div>
              <p className="text-sm font-medium leading-relaxed text-white/90">
                &ldquo;We made our weekend sale flyer in 4 minutes flat. Used to take 45 in Canva.&rdquo;
              </p>
              <p className="mt-2 text-xs font-bold uppercase tracking-wider text-primary">
                Rakesh <span className="font-normal text-white/55 normal-case tracking-normal">· Owner, Daily Mart</span>
              </p>
            </div>
          </div>
        </div>
      </aside>

      <header className="relative flex h-48 flex-col items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_0%,rgba(237,22,72,0.35),transparent_60%),linear-gradient(135deg,#08060a,#2d0810)] px-6 text-center text-white lg:hidden">
        <div className="pointer-events-none absolute inset-0 opacity-[0.15]" style={{ backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.6) 1px, transparent 1px)", backgroundSize: "22px 22px" }} />
        <div className="relative z-10">
          <BrandLockup centered />
        </div>
        <p className="relative z-10 mt-4 text-sm font-semibold text-white/85">Flyers in <span className="text-primary font-black">5 minutes</span>.</p>
      </header>
    </>
  );
}
