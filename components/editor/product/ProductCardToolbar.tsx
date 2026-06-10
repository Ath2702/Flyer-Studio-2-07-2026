"use client"

import { useState, type ReactNode, type SyntheticEvent } from "react"
import { Palette, Pencil, Trash2, Wand2 } from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { DEFAULT_PRODUCT_CARD_BACKGROUND } from "@/lib/product-controls"
import { cn } from "@/lib/utils"

interface ProductCardToolbarProps {
  color: string
  transparent: boolean
  visible: boolean
  onColorChange: (color: string) => void
  onTransparentChange: (transparent: boolean) => void
  onEdit: () => void
  onDelete: () => void
}

function stopToolbarEvent(event: SyntheticEvent) {
  event.stopPropagation()
}

function ToolButton({
  label,
  destructive,
  children,
  onClick,
}: {
  label: string
  destructive?: boolean
  children: ReactNode
  onClick?: () => void
}) {
  const button = (
    <Button
      type="button"
      aria-label={label}
      size="icon-sm"
      variant={destructive ? "destructive" : "secondary"}
      className={cn(
        "size-7 rounded-full border border-white/70 bg-white/95 shadow-sm hover:bg-white",
        destructive && "bg-[#ED1648] text-white hover:bg-[#d91442]"
      )}
      onMouseDown={stopToolbarEvent}
      onPointerDown={stopToolbarEvent}
      onClick={(event) => {
        event.stopPropagation()
        onClick?.()
      }}
    >
      {children}
    </Button>
  )

  return (
    <Tooltip>
      <TooltipTrigger render={button} />
      <TooltipContent className="bg-[#2D3340] text-white">{label}</TooltipContent>
    </Tooltip>
  )
}

export function ProductCardToolbar({
  color,
  transparent,
  visible,
  onColorChange,
  onTransparentChange,
  onEdit,
  onDelete,
}: ProductCardToolbarProps) {
  const [confirmOpen, setConfirmOpen] = useState(false)

  return (
    <TooltipProvider>
      <div
        data-testid="product-card-toolbar"
        className={cn(
          "selection-chrome product-card-toolbar absolute right-1.5 top-[42px] z-20 flex gap-1 rounded-full bg-[#2D3340]/88 p-1 shadow-sm backdrop-blur transition",
          visible ? "opacity-100" : "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100"
        )}
        onMouseDown={stopToolbarEvent}
        onPointerDown={stopToolbarEvent}
        onClick={stopToolbarEvent}
      >
        <Popover>
          <PopoverTrigger
            render={
              <Button
                type="button"
                aria-label="Background color"
                size="icon-sm"
                variant="secondary"
                className="size-7 rounded-full border border-white/70 bg-white/95 shadow-sm hover:bg-white"
                onMouseDown={stopToolbarEvent}
                onPointerDown={stopToolbarEvent}
              >
                <Palette />
              </Button>
            }
          />
          <PopoverContent className="w-56" align="end" side="bottom">
            <div className="grid gap-3">
              <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Card Background</div>
              <label className="grid grid-cols-[36px_minmax(0,1fr)] items-center gap-2">
                <input
                  aria-label="Product card background swatch"
                  type="color"
                  className="h-8 w-9 rounded-md border bg-transparent p-1"
                  value={color || DEFAULT_PRODUCT_CARD_BACKGROUND}
                  onChange={(event) => onColorChange(event.target.value)}
                />
                <input
                  aria-label="Product card background hex"
                  className="h-8 rounded-md border bg-background px-2 font-mono text-xs uppercase"
                  value={color || DEFAULT_PRODUCT_CARD_BACKGROUND}
                  onChange={(event) => onColorChange(event.target.value)}
                />
              </label>
              <Button type="button" size="sm" variant="outline" onClick={() => onColorChange(DEFAULT_PRODUCT_CARD_BACKGROUND)}>
                Reset Background
              </Button>
            </div>
          </PopoverContent>
        </Popover>

        <ToolButton label={transparent ? "Disable transparent card" : "Make card transparent"} onClick={() => onTransparentChange(!transparent)}>
          <Wand2 />
        </ToolButton>
        <ToolButton label="Edit product" onClick={onEdit}>
          <Pencil />
        </ToolButton>
        <ToolButton label="Remove from flyer" destructive onClick={() => setConfirmOpen(true)}>
          <Trash2 />
        </ToolButton>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove product from flyer?</AlertDialogTitle>
            <AlertDialogDescription>
              This will only remove the product from the current flyer. It will not delete it from inventory.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-[#ED1648] hover:bg-[#d91442]"
              onClick={() => { onDelete(); setConfirmOpen(false) }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  )
}
