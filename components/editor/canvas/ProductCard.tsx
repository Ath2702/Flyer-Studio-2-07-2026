"use client"

import { Copy, EyeOff, ImageIcon, MoveLeft, MoveRight, Pencil, X } from "lucide-react"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { Button } from "@/components/ui/button"
import { calculateDiscount } from "@/lib/discount"
import { formatMoney } from "@/lib/currency"
import type { Lang } from "@/lib/types"
import { cn } from "@/lib/utils"

interface ProductCardProps {
  id: string
  image_url: string | null
  name: string
  sale_price: number
  regular_price?: number | null
  unit?: string | null
  language: Lang
  badgeStyle: "red-left" | "red-floating" | "boxed" | "pill"
  badgeColor: string
  cardBackground: string
  cardRadius: number
  imageScale: number
  priceBadgeSize: number
  showMRP: boolean
  showDiscount: boolean
  showName: boolean
  testId?: string
  isSelected: boolean
  isHovered: boolean
  onSelect: () => void
  onEdit: () => void
  onReplaceImage: () => void
  onDuplicate: () => void
  onDelete: () => void
  onMoveLeft: () => void
  onMoveRight: () => void
  onHide: () => void
}

export function ProductCard({
  id,
  image_url,
  name,
  sale_price,
  regular_price,
  unit,
  language,
  badgeStyle,
  badgeColor,
  cardBackground,
  cardRadius,
  imageScale,
  priceBadgeSize,
  showMRP,
  showDiscount,
  showName,
  testId,
  isSelected,
  isHovered,
  onSelect,
  onEdit,
  onReplaceImage,
  onDuplicate,
  onDelete,
  onMoveLeft,
  onMoveRight,
  onHide,
}: ProductCardProps) {
  const discount = calculateDiscount(regular_price ?? undefined, sale_price)
  const floating = badgeStyle === "red-floating" || badgeStyle === "pill"
  const badgeScale = 1 + priceBadgeSize / 100

  return (
    <article
      data-testid={testId}
      data-product-id={id}
      className={cn("group relative grid h-full min-h-0 grid-rows-[minmax(0,1fr)_auto] overflow-hidden border border-emerald-700/20 transition", isSelected && "ring-2 ring-blue-500 ring-offset-2")}
      style={{ background: cardBackground, borderRadius: cardRadius }}
      onClick={(event) => {
        event.stopPropagation()
        onSelect()
      }}
    >
      <div className="relative flex min-h-0 items-center justify-center overflow-hidden bg-white">
        <div
          className={cn(
            "absolute left-0 top-2 z-10 origin-top-left bg-red-600 px-2.5 py-1.5 text-white shadow-sm",
            badgeStyle === "red-left" && "rounded-r",
            floating && "left-2 rounded",
            badgeStyle === "boxed" && "left-2 rounded border border-white/40",
            badgeStyle === "pill" && "rounded-full"
          )}
          style={{ background: badgeColor, transform: `scale(${badgeScale})` }}
        >
          <div data-testid="price" className="text-base font-black leading-none">{formatMoney(sale_price, "INR")}</div>
          {unit ? <div className={cn("text-[10px] font-bold leading-tight opacity-90", language === "en" && "uppercase")}>/{unit}</div> : null}
        </div>
        <SafeProductImage src={image_url} alt={name} fallbackName={name} className="h-[68%] max-h-[118px] w-auto p-1.5 transition-transform" style={{ transform: `scale(${imageScale})` }} />
        {isHovered ? (
          <div className="selection-chrome absolute right-2 top-2 z-20 flex gap-1 rounded-full bg-white/95 p-1 shadow">
            <Button type="button" data-testid="product-action-edit" data-product-id={id} size="icon-xs" variant="ghost" onClick={(event) => { event.stopPropagation(); onEdit() }} title="Edit">
              <Pencil />
            </Button>
            <Button type="button" data-testid="product-action-replace-image" data-product-id={id} size="icon-xs" variant="ghost" onClick={(event) => { event.stopPropagation(); onReplaceImage() }} title="Replace image">
              <ImageIcon />
            </Button>
            <Button type="button" data-testid="product-action-duplicate" data-product-id={id} size="icon-xs" variant="ghost" onClick={(event) => { event.stopPropagation(); onDuplicate() }} title="Duplicate">
              <Copy />
            </Button>
            <Button type="button" data-testid="product-action-delete" data-product-id={id} size="icon-xs" variant="ghost" onClick={(event) => { event.stopPropagation(); onDelete() }} title="Delete">
              <X />
            </Button>
          </div>
        ) : null}
      </div>
      <div className="grid gap-1 border-t border-emerald-700/10 p-2 text-center">
        {showName ? <div data-testid="product-name" className="line-clamp-2 text-xs font-black leading-tight">{name}</div> : null}
        <div className="flex items-center justify-center gap-2">
          {showMRP && regular_price ? <span className="text-xs font-medium text-muted-foreground line-through">{formatMoney(regular_price, "INR")}</span> : null}
          {showDiscount && discount.percentage > 0 ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">{discount.percentage}% OFF</span> : null}
        </div>
      </div>
      {isHovered ? (
        <div className="selection-chrome absolute bottom-2 right-2 flex gap-1">
          <Button type="button" data-testid="product-action-move-left" data-product-id={id} size="icon-xs" variant="secondary" onClick={(event) => { event.stopPropagation(); onMoveLeft() }} title="Move left">
            <MoveLeft />
          </Button>
          <Button type="button" data-testid="product-action-move-right" data-product-id={id} size="icon-xs" variant="secondary" onClick={(event) => { event.stopPropagation(); onMoveRight() }} title="Move right">
            <MoveRight />
          </Button>
          <Button type="button" data-testid="product-action-hide" data-product-id={id} size="icon-xs" variant="secondary" onClick={(event) => { event.stopPropagation(); onHide() }} title="Hide">
            <EyeOff />
          </Button>
        </div>
      ) : null}
    </article>
  )
}
