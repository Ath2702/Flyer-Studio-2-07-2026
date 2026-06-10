import type { ReactNode } from "react";
import { AuthShowcase } from "@/components/auth/AuthShowcase";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen w-full grid lg:grid-cols-2 bg-background">
      <AuthShowcase />
      <main className="relative flex items-center justify-center overflow-hidden bg-[#0d0d0d] px-6 py-10 text-white lg:px-12">
        <div className="pointer-events-none absolute -right-40 -top-40 size-96 rounded-full bg-[#ED1648]/8 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{ backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.6) 1px, transparent 1px)", backgroundSize: "24px 24px" }}
        />
        <div className="relative z-10 w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
