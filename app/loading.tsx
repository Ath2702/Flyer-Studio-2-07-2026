"use client"

import { FlyerStudioLogo } from "@/components/brand/FlyerStudioLogo"

export default function Loading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center p-8 text-center">
      <div className="relative mb-8 animate-scale-in">
        <div className="absolute -inset-4 rounded-full bg-primary/20 blur-2xl animate-soft-pulse" />
        <div className="relative flex size-24 items-center justify-center rounded-[16px] border border-border/50 bg-background shadow-2xl backdrop-blur-xl">
          <FlyerStudioLogo markOnly className="size-14" />
        </div>
      </div>
      <h2 className="animate-rise-in text-xl font-bold tracking-tight text-foreground">
        Loading Flyer Studiyo...
      </h2>
      <p className="mt-2 animate-rise-in text-sm text-muted-foreground [animation-delay:120ms]">
        Preparing your creative space.
      </p>
      <div className="mt-6 w-48 overflow-hidden rounded-full bg-muted/50 p-0.5 animate-fade-in [animation-delay:220ms]">
        <div className="h-1.5 rounded-full bg-primary animate-loading-fill" />
      </div>
    </div>
  )
}
