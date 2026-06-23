import { Suspense } from "react"

import { TemplatesBrowser } from "@/components/templates-browser/TemplatesBrowser"

export default function TemplatesPage() {
  return (
    <div className="animate-fade-in">
      <div className="mb-6 animate-rise-in">
        <h1 className="text-3xl font-black">Templates</h1>
        <p className="mt-1 text-muted-foreground">Pick a supermarket flyer template and start editing.</p>
      </div>
      <Suspense fallback={<div className="rounded-[8px] border bg-card p-6 text-sm font-semibold">Loading templates...</div>}>
        <TemplatesBrowser />
      </Suspense>
    </div>
  )
}
