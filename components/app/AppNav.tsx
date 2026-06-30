"use client"

import type { ReactNode } from "react"
import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTheme } from "next-themes"
import { Toaster } from "sonner"
import { ConfirmDialogProvider } from "@/components/common/ConfirmDialogProvider"
import {
  BarChart3,
  CreditCard,
  FlaskConical,
  Image as ImageIcon,
  LayoutTemplate,
  Menu,
  Moon,
  Package,
  Settings,
  ShoppingBasket,
  Sun,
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
import { clearShelfsnapLocalState } from "@/lib/basket-storage"
import { getBrowserSupabase } from "@/lib/supabase/client"
import { isAILabEnabled } from "@/lib/feature-flags"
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
  // AI Lab is hidden from the menu while the feature is disabled (see lib/feature-flags.ts).
  const visibleItems = isAILabEnabled() ? navItems : navItems.filter((item) => item.href !== "/ai-lab")

  return (
    <nav className={cn("flex flex-col gap-2", compact && "mt-4", collapsed && "items-center")}>
      {visibleItems.map(({ label, href, icon: Icon, testId }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`)

        return (
          <Link
            key={href}
            href={href}
            data-testid={testId}
            aria-label={collapsed ? label : undefined}
            title={collapsed ? label : undefined}
            className={cn(
              "group flex h-11 items-center gap-3 rounded-[8px] px-3 text-sm font-semibold transition-all duration-300 ease-out hover:scale-[1.02] active:scale-[0.98]",
              collapsed && "w-11 justify-center gap-0 px-0",
              active
                ? "bg-primary text-primary-foreground shadow-md"
                : "text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground"
            )}
          >
            <Icon className="size-4 shrink-0 transition-transform duration-300 group-hover:scale-110" aria-hidden />
            {!collapsed ? <span className="animate-subtle-slide-in">{label}</span> : <span className="sr-only">{label}</span>}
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
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    supabase.auth.getUser().then(({ data }: any) => {
      if (!data.user) return
      setUser({
        email: data.user.email ?? "",
        avatarUrl: data.user.user_metadata?.avatar_url ?? null,
      })
      })
      .catch(() => {})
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
    // Order matters: fire the auth-logout event first so listeners (query cache)
    // clear in-memory state, then wipe localStorage, then sign out of Supabase,
    // then force a full reload via window.location to drop any remaining React state.
    window.dispatchEvent(new Event("auth-logout"))
    clearShelfsnapLocalState()
    await supabase.auth.signOut()
    window.location.href = "/login"
  }

  if (!user) return null

  return (
    <div className={cn("mt-auto border-t border-border pt-4 transition-colors duration-300", collapsed ? "flex flex-col items-center gap-3" : "grid gap-3")}>
      <div className={cn("flex items-center gap-3 overflow-hidden", collapsed && "justify-center")}>
        {/* Avatar */}
        <div className="relative shrink-0">
          {user.avatarUrl ? (
            // OAuth avatar hosts vary by provider/user and are not all in next.config remotePatterns.
            <Image
              src={user.avatarUrl}
              alt="Profile"
              width={32}
              height={32}
              unoptimized
              className="size-8 rounded-full object-cover ring-2 ring-border"
            />
          ) : (
            <div className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-black text-primary-foreground ring-2 ring-border">
              {getInitials(user.email)}
            </div>
          )}
          <span className="absolute bottom-0 right-0 size-2.5 rounded-full bg-green-500 ring-2 ring-background" />
        </div>
        {!collapsed && <span className="truncate text-xs font-medium text-foreground">{user.email}</span>}
      </div>
      <button
        type="button"
        onClick={handleLogout}
        aria-label="Sign out"
        title={collapsed ? "Sign out" : undefined}
        className={cn(
          "group flex items-center gap-2 rounded-[8px] px-2 py-2 text-xs font-semibold text-muted-foreground transition-all duration-300 ease-out hover:scale-[1.02] hover:bg-accent/50 hover:text-accent-foreground",
          collapsed && "w-10 justify-center px-0"
        )}
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="size-4 shrink-0 transition-transform duration-300 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
        {!collapsed && <span>Sign out</span>}
      </button>
    </div>
  )
}

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])
  if (!mounted) return null

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      className="text-foreground transition-colors duration-300"
      aria-label="Toggle theme"
    >
      {theme === "dark" ? <Sun className="size-5" /> : <Moon className="size-5" />}
    </Button>
  )
}

export function TopNavHeader() {
  // Non-sticky + transparent: just the theme toggle in the top-right. Avoids a
  // translucent blurred bar lingering over the page while scrolling.
  return (
    <header className="hidden h-12 w-full items-center justify-end px-5 md:flex">
      <ThemeToggle />
    </header>
  )
}

export function AppShell({ children, maintenanceBanner }: { children: ReactNode; maintenanceBanner?: string }) {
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
      <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
        <DesktopAppSidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((current) => !current)} />
        <div className={cn("flex min-h-screen flex-col transition-[padding] duration-200 ease-out", sidebarCollapsed ? "md:pl-20" : "md:pl-64")}>
          {maintenanceBanner ? (
            <div className="border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-sm font-semibold text-amber-950">
              {maintenanceBanner}
            </div>
          ) : null}
          {!isStudioRoute && <TopNavHeader />}
          <MobileAppHeader />
          <main className={cn("flex-1", isStudioRoute ? "p-0" : "p-4 lg:p-5")}>{children}</main>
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
        "fixed inset-y-0 left-0 z-40 hidden flex-col overflow-y-auto border-r border-border bg-card transition-all duration-300 ease-out md:flex",
        collapsed ? "w-20 p-3" : "w-64 p-5"
      )}
    >
      <div className={cn("flex items-center", collapsed ? "flex-col justify-center gap-4" : "h-12 justify-between gap-2")}>
        <div className="min-w-0 shrink-0 text-foreground transition-colors duration-300">
          <FlyerStudioLogo markOnly={collapsed} />
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={collapsed ? "Open sidebar" : "Close sidebar"}
          aria-expanded={!collapsed}
          className="relative text-muted-foreground transition-transform active:scale-90 hover:bg-accent hover:text-accent-foreground"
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
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-border bg-card px-4 transition-colors duration-300 md:hidden">
      <div className="text-foreground transition-colors duration-300">
        <FlyerStudioLogo markOnly />
      </div>
      <div className="flex items-center gap-2">
        <ThemeToggle />
        <Sheet>
          <SheetTrigger
            render={
              <Button variant="outline" size="icon" aria-label="Open navigation">
                <Menu className="size-5" aria-hidden />
              </Button>
            }
          />
          <SheetContent side="left" className="w-72 bg-card p-0 text-foreground transition-colors duration-300">
            <SheetHeader className="border-b border-border transition-colors duration-300">
              <SheetTitle>
                <FlyerStudioLogo />
              </SheetTitle>
            </SheetHeader>
            <div className="flex h-full flex-col p-4">
              <NavLinks compact />
              <UserFooter />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  )
}
