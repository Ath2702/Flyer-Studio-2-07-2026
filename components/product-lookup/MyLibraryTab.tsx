"use client"

import { ChangeEvent, DragEvent, useMemo, useRef, useState } from "react"
import { Image as ImageIcon, Upload } from "lucide-react"
import { toast } from "sonner"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { saveLocalImage, useLocalImages } from "@/lib/image-storage"

interface MyLibraryTabProps {
  storeId?: string
  onPick: (imageUrl: string, name: string) => void
}

export function MyLibraryTab({ storeId = "store-demo", onPick }: MyLibraryTabProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState("")
  const [uploading, setUploading] = useState(false)
  const items = useLocalImages()
  void storeId

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return items
    return items.filter((item) => item.display_name.toLowerCase().includes(needle))
  }, [items, query])

  async function uploadFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("Upload a product image")
      return
    }

    setUploading(true)
    try {
      const imageUrl = await saveLocalImage(file, "library-upload")
      onPick(imageUrl, file.name.replace(/\.[^.]+$/, ""))
      toast.success("Product uploaded and assigned")
    } finally {
      setUploading(false)
    }
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (file) void uploadFile(file)
    event.target.value = ""
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    const file = event.dataTransfer.files?.[0]
    if (file) void uploadFile(file)
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input className="min-w-48 flex-1" placeholder="Search my library..." value={query} onChange={(event) => setQuery(event.target.value)} />
        <Button type="button" className="bg-green-600 hover:bg-green-700" onClick={() => inputRef.current?.click()} disabled={uploading}>
          <Upload className="size-4" aria-hidden /> Upload Product
        </Button>
        <input ref={inputRef} className="hidden" type="file" accept="image/*" onChange={onInputChange} />
      </div>
      <div
        className="flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-[8px] border border-dashed bg-muted/40 p-4 text-center text-sm font-semibold text-muted-foreground"
        onDragOver={(event) => event.preventDefault()}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
      >
        Drop product image here
        <span className="mt-1 text-xs">Saved locally for the demo</span>
      </div>
      <div className="text-xs font-semibold text-muted-foreground">Showing {filtered.length} of {items.length}</div>
      {filtered.length === 0 ? (
        <div className="rounded-[8px] border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
          <ImageIcon className="mx-auto mb-2 size-8 opacity-50" aria-hidden />
          Upload an image to add it to this product.
        </div>
      ) : null}
      <div className="grid max-h-[36vh] grid-cols-2 gap-3 overflow-auto sm:grid-cols-4">
        {filtered.map((item) => {
          const displayName = item.display_name
          return (
            <button
              key={item.id}
              type="button"
              className="rounded-[8px] border p-2 text-center transition hover:border-primary hover:bg-primary/5"
              onClick={() => onPick(item.image_url, displayName)}
            >
              <SafeProductImage src={item.image_url} alt={displayName} fallbackName={displayName} className="aspect-square w-full rounded-[8px]" />
              <div className="mt-2 line-clamp-2 text-xs font-semibold">{displayName}</div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
