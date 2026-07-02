import { redirect } from "next/navigation"

import { StoreOnboardingWizard } from "@/components/onboarding/StoreOnboardingWizard"
import { isStoreOnboardingComplete } from "@/lib/onboarding"
import { getServerSupabase } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

export default async function OnboardingPage() {
  const supabase = await getServerSupabase()
  if (!supabase) redirect("/login")

  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) redirect("/login")

  const { data: store, error } = await supabase
    .from("stores")
    .select("name, whatsapp_number, country_code, state, store_category, terms_accepted_at, privacy_accepted_at, onboarding_completed_at")
    .eq("owner_id", session.user.id)
    .maybeSingle()

  if (error) {
    console.error("[Onboarding] store lookup failed", error)
  }

  if (isStoreOnboardingComplete(store)) {
    redirect("/templates")
  }

  return <StoreOnboardingWizard initialStore={store ?? null} />
}
