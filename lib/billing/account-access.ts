"use client"

import { useCallback, useEffect, useState } from "react"

import type { AccountAccess } from "@/lib/server/account-gate"

export type { AccountAccess }

export async function fetchAccountAccess(signal?: AbortSignal): Promise<AccountAccess> {
  const response = await fetch("/api/account/status", {
    method: "GET",
    cache: "no-store",
    signal,
  })
  if (!response.ok) {
    throw new Error("Could not load account access")
  }
  return response.json() as Promise<AccountAccess>
}

export function useAccountAccess() {
  const [access, setAccess] = useState<AccountAccess | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const nextAccess = await fetchAccountAccess(signal)
      setAccess(nextAccess)
      setError(null)
      return nextAccess
    } catch (refreshError) {
      if (signal?.aborted) return null
      setError(refreshError instanceof Error ? refreshError.message : "Could not load account access")
      return null
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void refresh(controller.signal)
    const interval = window.setInterval(() => {
      void refresh()
    }, 60_000)

    return () => {
      controller.abort()
      window.clearInterval(interval)
    }
  }, [refresh])

  return { access, loading, error, refresh }
}
