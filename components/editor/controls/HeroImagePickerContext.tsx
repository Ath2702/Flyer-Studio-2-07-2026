"use client"

import { createContext, useContext, type ReactNode } from "react"

// Exposes the current flyer's hero-image URL to any ColorField in the editor
// tree so its "pick color from image" button can sample from the same image
// the user is looking at. `null` means "no hero image available" — the button
// falls back to the native EyeDropper on desktop or hides entirely on mobile.
const HeroImageUrlContext = createContext<string | null>(null)

export function HeroImageUrlProvider({ url, children }: { url: string | null; children: ReactNode }) {
  return <HeroImageUrlContext.Provider value={url}>{children}</HeroImageUrlContext.Provider>
}

export function useHeroImageUrl(): string | null {
  return useContext(HeroImageUrlContext)
}
