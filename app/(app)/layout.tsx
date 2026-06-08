import { redirect } from "next/navigation"
import { Toaster } from "sonner"

import { DesktopAppSidebar, MobileAppHeader } from "@/components/app/AppNav"
import { getServerSupabase } from "@/lib/supabase/server"

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = getServerSupabase()

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      redirect("/login")
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f7f8] text-foreground">
      <DesktopAppSidebar />
      <div className="flex min-h-screen flex-col lg:pl-60">
        <MobileAppHeader />
        <main className="flex-1 bg-[#f7f7f8] p-6 lg:p-8">{children}</main>
      </div>
      <Toaster richColors position="top-right" />
    </div>
  )
}
