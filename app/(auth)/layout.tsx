import type { ReactNode } from "react";
import { AuthShowcase } from "@/components/auth/AuthShowcase";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen w-full grid lg:grid-cols-2 bg-white text-slate-900 light">
      <AuthShowcase />
      <main className="relative flex items-center justify-center overflow-hidden bg-white px-6 py-10 text-slate-900 lg:px-12">
        <div className="pointer-events-none absolute -right-40 -top-40 size-96 rounded-full bg-primary/10 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-10"
          style={{ backgroundImage: "radial-gradient(circle, rgba(0,0,0,0.3) 1px, transparent 1px)", backgroundSize: "24px 24px" }}
        />
        <div className="relative z-10 w-full max-w-md bg-white">{children}</div>
      </main>
    </div>
  );
}
