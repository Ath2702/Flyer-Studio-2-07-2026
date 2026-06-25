"use client"

import { ChangeEvent, useRef, useState } from "react"
import { ImageIcon, RotateCcw, Search, Trash2, Upload, Wand2 } from "lucide-react"
import { toast } from "sonner"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TableCell, TableRow } from "@/components/ui/table"
import { BackgroundRemovalPrompt } from "@/components/ui/background-removal-prompt"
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

  const [pendingUpload, setPendingUpload] = useState<File | null>(null)
  const [isProcessingUpload, setIsProcessingUpload] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)

  async function handleUploadConfirm(removeBg: boolean) {
    if (!pendingUpload) return
    setIsProcessingUpload(true)
    setUploadProgress(0)
    try {
      const imageUrl = await saveLocalImage(pendingUpload, "inventory-upload", removeBg, setUploadProgress)
      onChange({ ...product, image_url: imageUrl, image_source: "custom-upload", is_custom_image: true })
      toast.success("Custom image attached")
    } catch (e) {
      toast.error("Failed to upload image")
    } finally {
      setIsProcessingUpload(false)
      setUploadProgress(null)
      setPendingUpload(null)
    }
  }

  async function uploadImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error("Upload a product image")
      event.target.value = ""
      return
    }
    try {
      setPendingUpload(file)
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
    <TableRow data-testid="inventory-row" data-product-id={product.id} className="transition-colors hover:bg-muted/30">
      <TableCell className="py-3">
        <div className="flex items-center gap-3">
          <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted">
            <SafeProductImage src={resolveProductImage(product)} alt={product.name} fallbackName={product.name} className="p-1" />
          </div>
          <Input className="h-8 min-w-44 font-semibold shadow-sm focus-visible:ring-1" value={product.name} onChange={(event) => onChange({ ...product, name: event.target.value })} />
        </div>
      </TableCell>
      <TableCell className="py-3 text-muted-foreground">{product.sku}</TableCell>
      <TableCell className="py-3">
        <Badge variant="secondary" className="font-medium">{product.category}</Badge>
      </TableCell>
      <TableCell className="py-3 text-muted-foreground font-medium">{product.regular_price ? formatMoney(product.regular_price) : "-"}</TableCell>
      <TableCell className="py-3">
        <Input
          className="h-8 w-24 shadow-sm focus-visible:ring-1"
          type="number"
          value={product.sale_price}
          onChange={(event) => onChange({ ...product, sale_price: Number(event.target.value) })}
        />
      </TableCell>
      <TableCell className="py-3">
        <Badge variant={product.image_source === "custom-upload" ? "default" : "outline"} className="capitalize">{product.image_source ?? "fallback"}</Badge>
      </TableCell>
      <TableCell className="py-3">
        <div className="flex items-center gap-1.5 opacity-70 transition-opacity hover:opacity-100 focus-within:opacity-100">
          <Button size="icon" variant="ghost" className="size-8" aria-label="Preview image" title="Preview image" onClick={() => window.open(resolveProductImage(product), "_blank", "noopener,noreferrer")}>
            <ImageIcon className="size-4" aria-hidden />
          </Button>
          <Button size="icon" variant="ghost" className="size-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50" aria-label="Swap image" title="Swap image" onClick={() => onSwapImage(product.id)}>
            <Search className="size-4" aria-hidden />
          </Button>
          <Button size="icon" variant="ghost" className="size-8" aria-label="Upload custom image" title="Upload custom image" onClick={() => inputRef.current?.click()}>
            <Upload className="size-4" aria-hidden />
          </Button>
          <Button size="icon" variant="ghost" className="size-8" aria-label="Remove background" title="Remove background" disabled={removingBg} onClick={removeBackground}>
            <Wand2 className="size-4" aria-hidden />
          </Button>
          <Button size="icon" variant="ghost" className="size-8" aria-label="Remove custom image" title="Remove custom image" onClick={removeCustomImage}>
            <RotateCcw className="size-4" aria-hidden />
          </Button>
          <Button size="icon" variant="ghost" className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive" aria-label="Delete product" title="Delete product" onClick={() => onDelete(product.id)}>
            <Trash2 className="size-4" aria-hidden />
          </Button>
          <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(event) => void uploadImage(event)} />
        </div>
      </TableCell>
      {pendingUpload ? (
        <BackgroundRemovalPrompt
          open={true}
          isProcessing={isProcessingUpload}
          progress={uploadProgress}
          onOpenChange={(open) => !open && setPendingUpload(null)}
          onConfirm={handleUploadConfirm}
        />
      ) : null}
    </TableRow>
  )
}
