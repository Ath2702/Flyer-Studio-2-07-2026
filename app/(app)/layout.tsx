import { redirect } from "next/navigation"

import { AppShell } from "@/components/app/AppNav"
import { PageTransition } from "@/components/app/PageTransition"
import { TrialBanner } from "@/components/app/TrialBanner"
import { isStoreOnboardingComplete } from "@/lib/onboarding"
import { resolveAccountAccess, type AccountAccess } from "@/lib/server/account-gate"
import { getServerSupabase } from "@/lib/supabase/server"

function supportWhatsAppHref(message: string) {
  const fallback = "919876543210"
  const phone = (process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || fallback).replace(/\D/g, "") || fallback
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}

function AccountGateScreen({
  title,
  message,
  action,
}: {
  title: string
  message: string
  action: { href: string; label: string }
}) {
  return (
    <main className="grid min-h-dvh place-items-center bg-muted/40 px-4">
      <section className="w-full max-w-md rounded-lg border bg-background p-6 text-center shadow-sm">
        <h1 className="text-2xl font-black">{title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">{message}</p>
        <a href={action.href} className="mt-5 inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90">
          {action.label}
        </a>
      </section>
    </main>
  )
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Local preview/screenshot escape hatch. OFF in production and normal dev — it
  // only opens when NEXT_PUBLIC_DEV_PREVIEW=1 is explicitly set on the dev process
  // (used to capture editor screenshots without a Supabase session). The default
  // build never sets this, so the auth gate below stays fully active.
  const devPreview = process.env.NEXT_PUBLIC_DEV_PREVIEW === "1"
  let accountAccess: AccountAccess | null = null

  if (!devPreview) {
    const supabase = await getServerSupabase()

    if (!supabase) {
      redirect("/login")
    }

    let session: Awaited<ReturnType<typeof supabase.auth.getSession>>["data"]["session"] = null
    try {
      const result = await supabase.auth.getSession()
      session = result.data.session
    } catch (error) {
      console.error("[AppLayout] getSession failed", error)
      redirect("/login")
    }

    if (!session) {
      redirect("/login")
    }

    try {
      accountAccess = await resolveAccountAccess(supabase, session.user.id, { accountEmail: session.user.email })
    } catch (error) {
      console.error("[AppLayout] resolveAccountAccess failed", error)
      accountAccess = null
    }

    if (accountAccess?.status === "pending_approval") {
      return (
        <AccountGateScreen
          title="Pending Approval"
          message="Your account is under review. We'll notify you shortly."
          action={{
            href: supportWhatsAppHref("Hi, my Flyer Studio account is pending approval."),
            label: "Contact Support",
          }}
        />
      )
    }

    if (accountAccess?.status === "locked" || accountAccess?.status === "suspended") {
      return (
        <AccountGateScreen
          title="Access Expired"
          message="Your trial has ended. Please upgrade your plan to continue."
          action={{ href: "/billing", label: "View billing" }}
        />
      )
    }

    const { data: storeSetup, error: storeSetupError } = await supabase
      .from("stores")
      .select("name, whatsapp_number, phone, country_code, state, terms_accepted_at, privacy_accepted_at, onboarding_completed_at")
      .eq("owner_id", session.user.id)
      .maybeSingle()

    if (storeSetupError) {
      console.error("[AppLayout] onboarding setup lookup failed", storeSetupError)
      redirect("/onboarding")
    }

    if (!isStoreOnboardingComplete(storeSetup)) {
      redirect("/onboarding")
    }
  }

  const maintenanceBanner = process.env.MAINTENANCE_BANNER?.trim()

  return (
    <AppShell maintenanceBanner={maintenanceBanner || undefined}>
      <TrialBanner initialAccess={accountAccess} />
      <PageTransition>{children}</PageTransition>
    </AppShell>
  )
}
