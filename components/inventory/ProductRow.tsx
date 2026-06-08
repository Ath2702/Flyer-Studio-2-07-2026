"use client"

import { ChangeEvent, useRef, useState } from "react"
import { ImageIcon, RotateCcw, Search, Trash2, Upload, Wand2 } from "lucide-react"
import { toast } from "sonner"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TableCell, TableRow } from "@/components/ui/table"
import { formatMoney } from "@/lib/currency"
import { saveLocalImage } from "@/lib/image-storage"
import { resolveProductImage } from "@/lib/resolve-product-image"
import type { Product } from "@/lib/types"

interface ProductRowProps {
  product: Product
  onChange: (product: Product) => void
  onDelete: (productId: string) => void
  onSwapImage: (productId: string) => void
}

export function ProductRow({ product, onChange, onDelete, onSwapImage }: ProductRowProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [removingBg, setRemovingBg] = useState(false)

  async function uploadImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error("Upload a product image")
      event.target.value = ""
      return
    }
    try {
      const imageUrl = await saveLocalImage(file, "inventory-upload")
      onChange({ ...product, image_url: imageUrl, image_source: "custom-upload", is_custom_image: true })
      toast.success("Custom image attached")
    } finally {
      event.target.value = ""
    }
  }

  async function removeBackground() {
    if (!product.image_url) {
      toast.info("Attach an image first")
      return
    }

    setRemovingBg(true)
    toast.info("Background removal skipped for demo; raw image kept")
    setRemovingBg(false)
  }

  function removeCustomImage() {
    if (!product.is_custom_image && product.image_source !== "custom-upload") {
      toast.info("This product is already using a fallback image")
      return
    }

    onChange({ ...product, image_url: null, image_source: "fallback", is_custom_image: false })
    toast.success("Using fallback image")
  }

  return (
    <TableRow data-testid="inventory-row" data-product-id={product.id}>
      <TableCell>
        <div className="flex items-center gap-3">
          <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border bg-muted">
            <SafeProductImage src={resolveProductImage(product)} alt={product.name} fallbackName={product.name} className="p-1" />
          </div>
          <Input className="min-w-44 font-semibold" value={product.name} onChange={(event) => onChange({ ...product, name: event.target.value })} />
        </div>
      </TableCell>
      <TableCell>{product.sku}</TableCell>
      <TableCell>{product.category}</TableCell>
      <TableCell>{product.regular_price ? formatMoney(product.regular_price) : "-"}</TableCell>
      <TableCell>
        <Input
          className="w-24"
          type="number"
          value={product.sale_price}
          onChange={(event) => onChange({ ...product, sale_price: Number(event.target.value) })}
        />
      </TableCell>
      <TableCell>
        <Badge variant={product.image_source === "custom-upload" ? "default" : "outline"}>{product.image_source ?? "fallback"}</Badge>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1">
          <Button size="icon-sm" variant="ghost" aria-label="Preview image" onClick={() => window.open(resolveProductImage(product), "_blank", "noopener,noreferrer")}>
            <ImageIcon className="size-4" aria-hidden />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label="Swap image" onClick={() => onSwapImage(product.id)}>
            <Search className="size-4" aria-hidden />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label="Upload custom image" onClick={() => inputRef.current?.click()}>
            <Upload className="size-4" aria-hidden />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label="Remove background" disabled={removingBg} onClick={removeBackground}>
            <Wand2 className="size-4" aria-hidden />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label="Remove custom image" onClick={removeCustomImage}>
            <RotateCcw className="size-4" aria-hidden />
          </Button>
          <Button size="icon-sm" variant="destructive" aria-label="Delete product" onClick={() => onDelete(product.id)}>
            <Trash2 className="size-4" aria-hidden />
          </Button>
          <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(event) => void uploadImage(event)} />
        </div>
      </TableCell>
    </TableRow>
  )
}
