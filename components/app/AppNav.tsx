"use client"

import type { ReactNode } from "react"
import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Toaster } from "sonner"
import { ConfirmDialogProvider } from "@/components/common/ConfirmDialogProvider"
import {
  BarChart3,
  CreditCard,
  FlaskConical,
  Image as ImageIcon,
  LayoutTemplate,
  Menu,
  Package,
  Settings,
  ShoppingBasket,
} from "lucide-react"

import { FlyerStudioLogo } from "@/components/brand/FlyerStudioLogo"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { getBrowserSupabase } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"

const navItems = [
  { label: "AI Lab", href: "/ai-lab", icon: FlaskConical, testId: "nav-ai-lab" },
  { label: "Templates", href: "/templates", icon: LayoutTemplate, testId: "nav-templates" },
  { label: "Baskets", href: "/baskets", icon: ShoppingBasket, testId: "nav-baskets" },
  { label: "Inventory", href: "/inventory", icon: Package, testId: "nav-inventory" },
  { label: "Library", href: "/library", icon: ImageIcon, testId: "nav-library" },
  { label: "My Flyers", href: "/flyers", icon: BarChart3, testId: "nav-flyers" },
  { label: "Store", href: "/store", icon: Settings, testId: "nav-store" },
  { label: "Billing", href: "/billing", icon: CreditCard, testId: "nav-billing" },
] as const

function NavLinks({ compact = false, collapsed = false }: { compact?: boolean; collapsed?: boolean }) {
  const pathname = usePathname()

  return (
    <nav className={cn("flex flex-col gap-2", compact && "mt-4", collapsed && "items-center")}>
      {navItems.map(({ label, href, icon: Icon, testId }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`)

        return (
          <Link
            key={href}
            href={href}
            data-testid={testId}
            aria-label={collapsed ? label : undefined}
            title={collapsed ? label : undefined}
            className={cn(
              "flex h-11 items-center gap-3 rounded-[8px] px-3 text-sm font-semibold text-white/75 transition hover:bg-white/10 hover:text-white",
              collapsed && "w-11 justify-center gap-0 px-0",
              active && "bg-sidebar-accent text-white shadow-sm shadow-red-950/30"
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            <span className={cn(collapsed && "sr-only")}>{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

function useCurrentUser() {
  const [user, setUser] = useState<{ email: string; avatarUrl: string | null } | null>(null)
  useEffect(() => {
    const supabase = getBrowserSupabase()
    if (!supabase) return
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return
      setUser({
        email: data.user.email ?? "",
        avatarUrl: data.user.user_metadata?.avatar_url ?? null,
      })
    })
  }, [])
  return user
}

function getInitials(email: string) {
  const parts = email.split("@")[0].split(/[._-]/)
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "U"
}

function UserFooter({ collapsed = false }: { collapsed?: boolean }) {
  const user = useCurrentUser()

  async function handleLogout() {
    const supabase = getBrowserSupabase()
    if (!supabase) return
    await supabase.auth.signOut()
    window.location.href = "/login"
  }

  if (!user) return null

  return (
    <div className={cn("mt-auto border-t border-sidebar-border pt-3", collapsed ? "flex flex-col items-center gap-2" : "grid gap-2")}>
      <div className={cn("flex items-center gap-2.5 overflow-hidden", collapsed && "justify-center")}>
        {/* Avatar */}
        <div className="relative shrink-0">
          {user.avatarUrl ? (
            <Image
              src={user.avatarUrl}
              alt="Profile"
              width={32}
              height={32}
              unoptimized
              className="size-8 rounded-full object-cover ring-2 ring-white/15"
            />
          ) : (
            <div className="flex size-8 items-center justify-center rounded-full bg-[#ED1648] text-xs font-black text-white ring-2 ring-white/15">
              {getInitials(user.email)}
            </div>
          )}
          <span className="absolute bottom-0 right-0 size-2 rounded-full bg-green-400 ring-1 ring-sidebar" />
        </div>
        {!collapsed && <span className="truncate text-xs text-white/60">{user.email}</span>}
      </div>
      <button
        type="button"
        onClick={handleLogout}
        aria-label="Sign out"
        title={collapsed ? "Sign out" : undefined}
        className={cn("flex items-center gap-2 rounded-[8px] px-2 py-1.5 text-xs font-semibold text-white/50 transition hover:bg-white/10 hover:text-white/80", collapsed && "w-10 justify-center px-0")}
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
        {!collapsed && <span>Sign out</span>}
      </button>
    </div>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const isStudioRoute = pathname.startsWith("/studio")
  const [sidebarCollapsed, setSidebarCollapsed] = useState(isStudioRoute)

  useEffect(() => {
    if (isStudioRoute) {
      setSidebarCollapsed(true)
    }
  }, [isStudioRoute])

  return (
    <ConfirmDialogProvider>
      <div className="min-h-screen bg-[#f7f7f8] text-foreground">
        <DesktopAppSidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((current) => !current)} />
        <div className={cn("flex min-h-screen flex-col transition-[padding] duration-200 ease-out", sidebarCollapsed ? "md:pl-20" : "md:pl-60")}>
          <MobileAppHeader />
          <main className={cn("flex-1 bg-[#f7f7f8]", isStudioRoute ? "p-0" : "p-6 lg:p-8")}>{children}</main>
        </div>
        <Toaster richColors position="top-right" />
      </div>
    </ConfirmDialogProvider>
  )
}

export function DesktopAppSidebar({
  collapsed = false,
  onToggle,
}: {
  collapsed?: boolean
  onToggle?: () => void
}) {
  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        "fixed inset-y-0 left-0 z-40 hidden flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar transition-[width,padding] duration-200 ease-out md:flex",
        collapsed ? "w-20 p-3" : "w-60 p-4"
      )}
    >
      <div className={cn("flex items-center", collapsed ? "flex-col justify-center gap-3" : "h-12 justify-between gap-2")}>
        <FlyerStudioLogo markOnly={collapsed} tone="dark" className="min-w-0 shrink-0" />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={collapsed ? "Open sidebar" : "Close sidebar"}
          aria-expanded={!collapsed}
          className="border border-white/10 text-white hover:bg-white/10 hover:text-white"
          onClick={onToggle}
        >
          <Menu className="size-5" aria-hidden />
        </Button>
      </div>
      <div className={cn("mt-8 flex flex-1 flex-col", collapsed && "mt-6")}>
        <NavLinks collapsed={collapsed} />
        <UserFooter collapsed={collapsed} />
      </div>
    </aside>
  )
}

export function MobileAppHeader() {
  return (
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-sidebar-border bg-sidebar px-4 md:hidden">
      <FlyerStudioLogo markOnly tone="dark" />
      <Sheet>
        <SheetTrigger
          render={
            <Button variant="outline" size="icon" aria-label="Open navigation">
              <Menu className="size-5" aria-hidden />
            </Button>
          }
        />
        <SheetContent side="left" className="w-72 bg-sidebar p-0 text-white">
          <SheetHeader className="border-b border-sidebar-border">
            <SheetTitle>
              <FlyerStudioLogo tone="dark" />
            </SheetTitle>
          </SheetHeader>
          <div className="flex h-full flex-col p-4">
            <NavLinks compact />
            <UserFooter />
          </div>
        </SheetContent>
      </Sheet>
    </header>
  )
}
