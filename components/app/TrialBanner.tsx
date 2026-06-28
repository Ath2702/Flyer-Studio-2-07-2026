"use client"

import Link from "next/link"
import { X } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { useAccountAccess, type AccountAccess } from "@/lib/billing/account-access"

export function TrialBanner({ initialAccess }: { initialAccess?: AccountAccess | null }) {
  const { access } = useAccountAccess()
  const [dismissed, setDismissed] = useState(false)
  const current = access ?? initialAccess ?? null

  if (dismissed || !current) return null

  if (current.status === "trial") {
    return (
      <div className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-950">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <span>Trial: {current.trialCreditsRemaining}/3 templates remaining</span>
          <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-emerald-950" onClick={() => setDismissed(true)} aria-label="Dismiss trial banner">
            <X className="size-4" />
          </Button>
        </div>
      </div>
    )
  }

  if (current.status === "trial_expired" && current.lockoutCountdownDays > 0) {
    return (
      <div className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-950">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <span>
            Your trial expired. Upgrade within {current.lockoutCountdownDays} days or switch to Free plan. After that, your account will be locked.
          </span>
          <div className="flex items-center gap-2">
            <Link href="/billing" className="rounded-md bg-amber-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-800">
              View plans
            </Link>
            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-amber-950" onClick={() => setDismissed(true)} aria-label="Dismiss trial banner">
              <X className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return null
}
