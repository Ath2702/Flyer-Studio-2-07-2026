"use client"

import { useCallback, useEffect, useState } from "react"

import type { AccountAccess } from "@/lib/server/account-gate"

export type { AccountAccess }

let _accessCache: { data: AccountAccess; expiresAt: number } | null = null
let _inFlight: Promise<AccountAccess> | null = null
const ACCESS_CACHE_TTL_MS = 30_000

export async function fetchAccountAccess(signal?: AbortSignal): Promise<AccountAccess> {
  if (_accessCache && Date.now() < _accessCache.expiresAt) return _accessCache.data
  if (_inFlight && !signal) return _inFlight
  const req = fetch("/api/account/status", { method: "GET", cache: "no-store", signal })
    .then(async (response) => {
      if (!response.ok) throw new Error("Could not load account access")
      const data = await response.json() as AccountAccess
      _accessCache = { data, expiresAt: Date.now() + ACCESS_CACHE_TTL_MS }
      return data
    })
    .finally(() => { _inFlight = null })
  if (!signal) _inFlight = req
  return req
}

export function invalidateAccountAccessCache() {
  _accessCache = null
  _inFlight = null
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
