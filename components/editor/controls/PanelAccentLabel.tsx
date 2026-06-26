import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

interface PanelAccentLabelProps {
  children: ReactNode
  icon: LucideIcon
  testId?: string
  className?: string
  uppercase?: boolean
}

export function PanelAccentLabel({ children, icon: Icon, testId, className, uppercase = true }: PanelAccentLabelProps) {
  return (
    <div
      data-testid={testId}
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-emerald-600",
        uppercase && "uppercase",
        className
      )}
    >
      <Icon data-testid={testId ? `${testId}-icon` : undefined} className="size-3.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </div>
  )
}
