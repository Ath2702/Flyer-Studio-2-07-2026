"use client"

import { useEffect, useState } from "react"
import { Info } from "lucide-react"

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { AI_LAB_CREDITS_CHANGED_EVENT, getGenerationsRemaining } from "@/lib/ai-lab/credits"

const LABELS: Record<string, { left: (count: number) => string; reset: string; help: string }> = {
  en: {
    left: (count) => `${count} ${count === 1 ? "flyer" : "flyers"} left today`,
    reset: "Resets at midnight",
    help: "AI Lab includes 5 new flyers per day and 3 refinements per flyer.",
  },
  hi: {
    left: (count) => `आज ${count} फ्लायर बचे हैं`,
    reset: "आधी रात को रीसेट होगा",
    help: "AI Lab में हर दिन 5 नए फ्लायर और हर फ्लायर के लिए 3 सुधार मिलते हैं।",
  },
  mr: {
    left: (count) => `आज ${count} फ्लायर बाकी`,
    reset: "मध्यरात्री रीसेट होईल",
    help: "AI Lab मध्ये दररोज 5 नवीन फ्लायर्स आणि प्रत्येक फ्लायरसाठी 3 सुधारणा मिळतात.",
  },
}

export function AILabCreditBadge({ language }: { language: string }) {
  const [remaining, setRemaining] = useState(() => getGenerationsRemaining())
  const labels = LABELS[language] ?? LABELS.en
  const text = remaining > 0 ? labels.left(remaining) : labels.reset

  useEffect(() => {
    const sync = () => setRemaining(getGenerationsRemaining())
    window.addEventListener(AI_LAB_CREDITS_CHANGED_EVENT, sync)
    window.addEventListener("storage", sync)
    sync()
    return () => {
      window.removeEventListener(AI_LAB_CREDITS_CHANGED_EVENT, sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            className="inline-flex h-9 items-center gap-2 rounded-[8px] border border-[#FCA5A5] bg-[#FFF1F3] px-3 text-xs font-black text-[#9F1239] transition hover:bg-[#FFE4E9]"
          >
            {text}
            <Info className="size-3.5" aria-hidden />
          </button>
        }
      />
      <PopoverContent align="end" className="w-64 text-xs leading-relaxed">
        {labels.help}
      </PopoverContent>
    </Popover>
  )
}
