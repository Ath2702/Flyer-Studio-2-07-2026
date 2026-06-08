"use client"

import { useState } from "react"

import { MyLibraryTab } from "@/components/product-lookup/MyLibraryTab"
import { SearchProductsTab } from "@/components/product-lookup/SearchProductsTab"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { imageBank } from "@/lib/sample-data"
import { cn } from "@/lib/utils"

export function ProductLookupDialog({
  open,
  onOpenChange,
  onPick,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (imageUrl: string, name: string) => void
}) {
  const [tab, setTab] = useState<"search" | "library">("search")

  function pick(imageUrl: string, name: string) {
    onPick(imageUrl, name)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Product Lookup</DialogTitle>
        </DialogHeader>
        <div className="flex gap-2 rounded-[8px] bg-muted p-1">
          {[
            ["search", "Search Products"],
            ["library", "My Library"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={cn("flex-1 rounded-[8px] px-3 py-2 text-sm font-semibold", tab === value ? "bg-background shadow-sm" : "text-muted-foreground")}
              onClick={() => setTab(value as "search" | "library")}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === "search" ? <SearchProductsTab imageBank={imageBank} onPick={pick} /> : <MyLibraryTab onPick={pick} />}
      </DialogContent>
    </Dialog>
  )
}
