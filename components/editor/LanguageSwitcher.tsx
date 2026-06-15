"use client"

import { useEditorStore } from "@/lib/editor-store"
import type { Lang } from "@/lib/types"
import { cn } from "@/lib/utils"

const languages: Array<{ value: Lang; label: string }> = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी" },
  { value: "mr", label: "मराठी" },
]

export function LanguageSwitcher({ className }: { className?: string }) {
  const lang = useEditorStore((state) => state.currentLanguage)
  const setLang = useEditorStore((state) => state.setLanguage)

  return (
    <div data-testid="language-switcher" className={cn("inline-flex rounded-lg bg-secondary p-1", className)} aria-label="Flyer language">
      {languages.map((language) => (
        <button
          key={language.value}
          type="button"
          data-testid={`lang-${language.value}`}
          onClick={() => setLang(language.value)}
          className={cn(
            "rounded-md px-3 py-1 text-sm font-medium transition",
            lang === language.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
          aria-pressed={lang === language.value}
        >
          {language.label}
        </button>
      ))}
    </div>
  )
}
