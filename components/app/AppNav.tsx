"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BarChart3,
  CreditCard,
  Image as ImageIcon,
  LayoutTemplate,
  Menu,
  Package,
  Settings,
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
import { cn } from "@/lib/utils"

const navItems = [
  { label: "Templates", href: "/templates", icon: LayoutTemplate },
  { label: "Inventory", href: "/inventory", icon: Package },
  { label: "Library", href: "/library", icon: ImageIcon },
  { label: "Flyers", href: "/flyers", icon: BarChart3 },
  { label: "Store", href: "/store", icon: Settings },
  { label: "Billing", href: "/billing", icon: CreditCard },
] as const

function NavLinks({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname()

  return (
    <nav className={cn("flex flex-col gap-2", compact && "mt-4")}>
      {navItems.map(({ label, href, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`)

        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex h-11 items-center gap-3 rounded-[8px] px-3 text-sm font-semibold text-white/75 transition hover:bg-white/10 hover:text-white",
              active && "bg-sidebar-accent text-white shadow-sm shadow-red-950/30"
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            <span>{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

export function DesktopAppSidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar p-4 md:flex">
      <FlyerStudioLogo tone="dark" className="shrink-0" />
      <div className="mt-8 min-h-0">
        <NavLinks />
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
          <div className="p-4">
            <NavLinks compact />
          </div>
        </SheetContent>
      </Sheet>
    </header>
  )
}
