"use client"

import { useCallback, useEffect, useRef } from "react"
import { Image as ImageIcon, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { SafeProductImage } from "@/components/common/SafeProductImage"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { deleteLocalImage, saveLocalImage, updateLocalImage, useLocalImages, type LocalImageSource } from "@/lib/image-storage"

export default function LibraryPage() {
  const items = useLocalImages()
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFiles = useCallback(async (files: FileList | null, source: LocalImageSource = "library-upload") => {
    if (!files) return
    let count = 0
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue
      await saveLocalImage(file, source)
      count++
    }
    if (count) toast.success(`Added ${count} image${count > 1 ? "s" : ""}`)
  }, [])

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (event.clipboardData?.files.length) {
        void handleFiles(event.clipboardData.files, "pasted")
      }
    }
    document.addEventListener("paste", onPaste)
    return () => document.removeEventListener("paste", onPaste)
  }, [handleFiles])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black">Your Image Library</h1>
          <p className="text-muted-foreground">Upload product photos or paste screenshots (Ctrl+V).</p>
        </div>
        <Button onClick={() => inputRef.current?.click()}>
          <Upload className="mr-2 h-4 w-4" aria-hidden /> Upload Photos
        </Button>
        <input
          ref={inputRef}
          data-testid="library-upload-button"
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(event) => {
            void handleFiles(event.target.files)
            event.target.value = ""
          }}
        />
      </div>

      <Card
        className="cursor-pointer border-2 border-dashed p-12 text-center transition hover:border-primary hover:bg-primary/5"
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          void handleFiles(event.dataTransfer.files)
        }}
      >
        <Upload className="mx-auto mb-3 h-12 w-12 text-muted-foreground" aria-hidden />
        <p className="font-semibold">Drop product photos here</p>
        <p className="mt-1 text-sm text-muted-foreground">PNG / JPG up to 5MB each - Or paste with Ctrl+V</p>
      </Card>

      {items.length === 0 ? (
        <div className="py-12 text-center text-muted-foreground">
          <ImageIcon className="mx-auto mb-3 h-16 w-16 opacity-40" aria-hidden />
          <p className="font-medium">No images yet</p>
          <p className="text-sm">Upload your first product photo above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((img) => (
            <Card key={img.id} data-testid="library-image" className="group relative overflow-hidden">
              <div className="aspect-square bg-muted">
                <SafeProductImage src={img.image_url} alt={img.display_name} fallbackName={img.display_name} />
              </div>
              <div className="grid gap-2 p-3">
                <Badge variant="outline" className="w-fit">
                  {img.source}
                </Badge>
                <Input
                  value={img.display_name}
                  onChange={(event) => updateLocalImage(img.id, { display_name: event.target.value })}
                  aria-label={`Name for ${img.display_name}`}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  deleteLocalImage(img.id)
                  toast.success("Removed")
                }}
                className="absolute right-2 top-2 rounded-full bg-destructive p-1.5 text-destructive-foreground opacity-0 transition group-hover:opacity-100"
                aria-label={`Remove ${img.display_name}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
              </button>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
