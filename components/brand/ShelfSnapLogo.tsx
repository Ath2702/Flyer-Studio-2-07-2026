import { ShoppingBasket } from "lucide-react"

import { cn } from "@/lib/utils"

interface ShelfSnapLogoProps {
  className?: string
  markOnly?: boolean
}

export function ShelfSnapLogo({ className, markOnly = false }: ShelfSnapLogoProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="flex size-10 items-center justify-center rounded-[8px] bg-[#E11D2A] text-white shadow-sm">
        <ShoppingBasket aria-hidden />
      </div>
      {!markOnly && (
        <div className="leading-none">
          <div className="text-sm font-semibold tracking-normal text-foreground">ShelfSnap</div>
          <div className="mt-1 text-xs text-muted-foreground">Supermarket flyer studio</div>
        </div>
      )}
    </div>
  )
}
