"use client"

import { useState, type ReactNode, type SyntheticEvent } from "react"
import { Palette, Pencil, Trash2, Wand2 } from "lucide-react"
import { HexColorPicker } from "react-colorful"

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
  onColorReset: () => void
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
  testId,
  children,
  onClick,
}: {
  label: string
  destructive?: boolean
  testId?: string
  children: ReactNode
  onClick?: () => void
}) {
  const button = (
    <Button
      type="button"
      aria-label={label}
      data-testid={testId}
      size="icon-sm"
      variant={destructive ? "destructive" : "secondary"}
      className={cn(
        "size-7 rounded-full border-0 bg-transparent text-foreground shadow-none transition-colors hover:bg-accent hover:text-accent-foreground [&_svg]:size-[16px]",
        destructive && "bg-transparent text-destructive hover:bg-destructive hover:text-destructive-foreground"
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
      <TooltipContent side="bottom" sideOffset={6} className="bg-popover text-popover-foreground shadow-md border border-border font-medium">{label}</TooltipContent>
    </Tooltip>
  )
}

export function ProductCardToolbar({
  color,
  transparent,
  visible,
  onColorChange,
  onColorReset,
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
          // Anchored inside the card, just above the name strip, so it stays
          // clear of the price/badge row AND the centered edit overlay, and
          // nothing clips against the grid's overflow-hidden wrapper.
          "selection-chrome product-card-toolbar absolute bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-1 rounded-full border border-border bg-background/95 p-1 shadow-lg backdrop-blur transition-all duration-200",
          visible ? "opacity-100 translate-y-0" : "pointer-events-none translate-y-1 opacity-0 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100"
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
                className="size-7 rounded-full border-0 bg-transparent text-foreground shadow-none transition-colors hover:bg-accent hover:text-accent-foreground [&_svg]:size-[16px]"
                onMouseDown={stopToolbarEvent}
                onPointerDown={stopToolbarEvent}
              >
                <Palette />
              </Button>
            }
          />
          <PopoverContent className="w-auto p-3" align="end" side="bottom">
            <div className="grid gap-3">
              <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Card Background</div>
              {/* Graph-based color picker (react-colorful) — same widget the
                 QuickPaletteBar and ColorField already use. Replaces the
                 native <input type="color"> which fell back to a browser-
                 specific picker on tablet/Android that varied per device,
                 so users on those platforms had no reliable way to pick a
                 custom color. */}
              <HexColorPicker
                color={color || DEFAULT_PRODUCT_CARD_BACKGROUND}
                onChange={onColorChange}
                style={{ width: 200, height: 160 }}
              />
              <input
                aria-label="Product card background hex"
                className="h-9 w-full rounded-md border bg-background px-2 font-mono text-xs uppercase text-foreground"
                value={color || DEFAULT_PRODUCT_CARD_BACKGROUND}
                onChange={(event) => onColorChange(event.target.value)}
              />
              <Button type="button" size="sm" variant="outline" onClick={onColorReset}>
                Reset Background
              </Button>
            </div>
          </PopoverContent>
        </Popover>

        <ToolButton label={transparent ? "Disable transparent card" : "Make card transparent"} onClick={() => onTransparentChange(!transparent)}>
          <Wand2 />
        </ToolButton>
        <ToolButton label="Edit product" testId="product-action-edit" onClick={onEdit}>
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
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors"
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
