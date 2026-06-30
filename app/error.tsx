"use client"

import { useEffect } from "react"
import { Button } from "@/components/ui/button"

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    if (typeof window !== "undefined") {
      console.error("[App error boundary]", error)
    }
  }, [error])

  return (
    <main className="grid min-h-dvh place-items-center bg-muted/40 px-4">
      <section className="w-full max-w-md rounded-lg border bg-background p-6 text-center shadow-sm">
        <h1 className="text-2xl font-black">Something went wrong</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          We hit an unexpected issue. Your work has been saved automatically. Try again, or reload the page.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Button type="button" onClick={() => reset()} variant="default">Try again</Button>
          <Button type="button" onClick={() => window.location.reload()} variant="outline">Reload page</Button>
        </div>
        {error.digest ? (
          <p className="mt-4 text-[10px] text-muted-foreground/60">Error code: {error.digest}</p>
        ) : null}
      </section>
    </main>
  )
}
