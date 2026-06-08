import Image from "next/image";

import { APP_BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

function BrandLockup({ centered = false }: { centered?: boolean }) {
  return (
    <div className={cn("flex items-center gap-3", centered && "justify-center")}>
      <Image src={APP_BRAND.logoSrc} alt={APP_BRAND.logoAlt} width={260} height={88} className="h-14 w-52 object-contain drop-shadow-[0_8px_22px_rgba(0,0,0,0.25)]" />
      <div className="leading-none">
        <div className="text-xl font-bold text-white">{APP_BRAND.name}</div>
        <div className="mt-1 text-xs text-white/70">{APP_BRAND.subtitle}</div>
      </div>
    </div>
  );
}

interface FlyerCardProps {
  className?: string;
  product: string;
  badge: string;
  oldPrice: string;
  salePrice: string;
  gradient: string;
}

function FlyerCard({ className, product, badge, oldPrice, salePrice, gradient }: FlyerCardProps) {
  return (
    <div className={cn("absolute w-44 rounded-xl bg-white p-3 text-foreground shadow-2xl shadow-black/25", className)}>
      <div className={cn("flex h-20 items-center justify-center rounded-lg bg-gradient-to-br", gradient)}>
        <span className="flex size-12 items-center justify-center rounded-full bg-white/75 text-xs font-black tracking-wide text-foreground shadow-sm">
          {badge}
        </span>
      </div>
      <div className="mt-2 text-xs font-semibold">{product}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="text-[10px] text-muted-foreground line-through">&#8377;{oldPrice}</span>
        <span className="text-lg font-black text-[#ED1648]">&#8377;{salePrice}</span>
      </div>
    </div>
  );
}

export function AuthShowcase() {
  return (
    <>
      <aside className="relative hidden min-h-screen overflow-hidden bg-[radial-gradient(circle_at_18%_18%,rgba(239,56,56,0.55),transparent_28%),linear-gradient(135deg,#050505_0%,#171717_48%,#3a1010_100%)] p-12 text-white lg:flex lg:flex-col">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              "radial-gradient(circle at 15% 20%, rgba(255,255,255,0.26) 0 120px, transparent 121px), radial-gradient(circle at 92% 72%, rgba(255,255,255,0.16) 0 170px, transparent 171px)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.55) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />

        <div className="relative z-10">
          <BrandLockup />
        </div>

        <div className="relative z-10 mt-20 max-w-xl">
          <h1 className="font-black text-4xl leading-tight xl:text-5xl">Flyers your customers will actually open.</h1>
          <p className="mt-4 max-w-sm text-lg text-white/85">
            Make WhatsApp-ready and print-ready supermarket flyers in under 5 minutes. Built for kirana stores,
            hypermarkets, and grocery chains.
          </p>
        </div>

        <div className="relative z-10 mt-8 min-h-[320px] flex-1">
          <FlyerCard
            className="bottom-14 left-4 rotate-[-6deg]"
            product="Amul Gold Milk"
            badge="MILK"
            oldPrice="70"
            salePrice="65"
            gradient="from-amber-200 to-orange-300"
          />
          <FlyerCard
            className="bottom-32 left-40 rotate-[3deg]"
            product="Farm Fresh Tomato"
            badge="TOM"
            oldPrice="55"
            salePrice="45"
            gradient="from-red-200 to-rose-400"
          />
          <FlyerCard
            className="bottom-2 left-72 rotate-[8deg]"
            product="Weekend Chips"
            badge="CHIP"
            oldPrice="140"
            salePrice="120"
            gradient="from-lime-200 to-emerald-300"
          />
        </div>

        <div className="relative z-10">
          <p className="text-sm italic text-white/80">
            &quot;We made our weekend sale flyer in 4 minutes flat. Used to take 45 in Canva.&quot; &mdash; Rakesh, Daily Mart
          </p>
          <p className="mt-2 text-xs text-white/60">Used by 12+ supermarkets across India</p>
        </div>
      </aside>

      <header className="flex h-48 flex-col items-center justify-center bg-[linear-gradient(135deg,#050505,#2a0b0b)] px-6 text-center text-white lg:hidden">
        <BrandLockup centered />
        <p className="mt-4 text-sm font-medium text-white/80">Flyers in 5 minutes.</p>
      </header>
    </>
  );
}
