import { CalendarDays } from "lucide-react"

interface DateContainerProps {
  validFrom: string
  validTo: string
  className?: string
}

export function DateContainer({ validFrom, validTo, className }: DateContainerProps) {
  if (!validFrom || !validTo) {
    return null
  }

  return (
    <div className={className}>
      <CalendarDays aria-hidden className="size-4" />
      <span>
        Valid {validFrom} - {validTo}
      </span>
    </div>
  )
}
