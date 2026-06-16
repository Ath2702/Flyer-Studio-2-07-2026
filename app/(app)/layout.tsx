import { redirect } from "next/navigation"

import { AppShell } from "@/components/app/AppNav"
import { PageTransition } from "@/components/app/PageTransition"
import { SmoothScrollProvider } from "@/components/app/SmoothScrollProvider"
import { getServerSupabase } from "@/lib/supabase/server"

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Local preview/screenshot escape hatch. OFF in production and normal dev — it
  // only opens when NEXT_PUBLIC_DEV_PREVIEW=1 is explicitly set on the dev process
  // (used to capture editor screenshots without a Supabase session). The default
  // build never sets this, so the auth gate below stays fully active.
  const devPreview = process.env.NEXT_PUBLIC_DEV_PREVIEW === "1"

  if (!devPreview) {
    const supabase = await getServerSupabase()

    if (!supabase) {
      redirect("/login")
    }

    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session) {
      redirect("/login")
    }
  }

  return (
    <AppShell>
      <SmoothScrollProvider>
        <PageTransition>{children}</PageTransition>
      </SmoothScrollProvider>
    </AppShell>
  )
}

