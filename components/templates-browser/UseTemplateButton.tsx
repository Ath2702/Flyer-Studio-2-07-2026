"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"

import { Button } from "@/components/ui/button"

interface UseTemplateButtonProps {
  templateSlug: string
  templateName: string
}

export function UseTemplateButton({ templateSlug, templateName }: UseTemplateButtonProps) {
  const router = useRouter()
  const [creating, setCreating] = useState(false)

  async function createFlyer() {
    setCreating(true)
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), 5000)
    try {
      const response = await fetch("/api/flyers/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ templateSlug, title: templateName }),
      })

      if (response.ok) {
        const payload = (await response.json()) as { flyerId?: string }
        if (payload.flyerId) {
          router.push(`/studio/${payload.flyerId}`)
          return
        }
      }

      router.push(`/studio/${templateSlug}`)
    } catch {
      router.push(`/studio/${templateSlug}`)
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
