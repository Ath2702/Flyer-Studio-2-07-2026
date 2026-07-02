"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { fetchAccountAccess } from "@/lib/billing/account-access"

interface UseTemplateButtonProps {
  templateSlug: string
  templateName: string
}

export function UseTemplateButton({ templateSlug, templateName }: UseTemplateButtonProps) {
  const router = useRouter()
  const [creating, setCreating] = useState(false)

  async function createFlyer() {
    setCreating(true)
    router.push(`/studio/${templateSlug}`)

    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), 5000)
    try {
      const accountAccess = await fetchAccountAccess(controller.signal).catch(() => null)
      if (accountAccess && !accountAccess.canUseEditor) {
        toast.error(accountAccess.message || "Please upgrade your plan to edit flyers.")
        router.replace("/billing")
        return
      }

      if (accountAccess?.status === "trial") {
        const trialResponse = await fetch("/api/trial/use-credit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ templateSlug }),
        })
        if (!trialResponse.ok) {
          const payload = await trialResponse.json().catch(() => null) as { error?: string } | null
          toast.error(payload?.error ?? "Trial credits used up. Upgrade to continue.")
          router.replace("/billing")
          return
        }
      }

      const response = await fetch("/api/flyers/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ templateSlug, title: templateName }),
      })

      if (response.ok) {
        const payload = (await response.json()) as { flyerId?: string }
        if (payload.flyerId) {
          router.replace(`/studio/${payload.flyerId}`)
          return
        }
      }
    } catch {
      // Offline fallback keeps the already-open slug-based template flow.
    } finally {
      window.clearTimeout(timeoutId)
      setCreating(false)
    }
  }

  return (
    <Button type="button" onClick={createFlyer} disabled={creating}>
      {creating ? "Creating..." : "Use this template"}
    </Button>
  )
}
