import { redirect } from "next/navigation"

import { AppShell } from "@/components/app/AppNav"
import { getServerSupabase } from "@/lib/supabase/server"

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = getServerSupabase()

  if (!supabase) {
    redirect("/login")
  }

  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    redirect("/login")
  }

  return <AppShell>{children}</AppShell>
}
