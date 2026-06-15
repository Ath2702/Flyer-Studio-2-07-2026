"use client"

import { getLanguagesForRegion } from "@/lib/ai-lab/languages"
import { cn } from "@/lib/utils"

export function LanguagePicker({
  countryCode,
  value,
  onChange,
}: {
  countryCode: string
  value: string
  onChange: (language: string) => void
}) {
  const languages = getLanguagesForRegion(countryCode || "IN")

  return (
    <div className="flex flex-wrap gap-2" aria-label="Choose flyer language">
      {languages.map((language) => (
        <button
          key={language.code}
          type="button"
          data-testid={`ai-lab-language-${language.code}`}
          dir={language.rtl ? "rtl" : "ltr"}
          onClick={() => onChange(language.code)}
          className={cn(
            "h-10 rounded-[8px] border px-4 text-sm font-black transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ED1648]/40",
            value === language.code
              ? "border-[#ED1648] bg-[#ED1648] text-white shadow-sm"
              : "border-[#E5E7EB] bg-white text-[#2D3340] hover:border-[#ED1648]/40 hover:bg-[#FFF1F3]"
          )}
          aria-pressed={value === language.code}
        >
          {language.label}
        </button>
      ))}
    </div>
  )
}
