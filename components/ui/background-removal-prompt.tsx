import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

interface BackgroundRemovalPromptProps {
  open: boolean
  isProcessing: boolean
  progress: number | null
  onOpenChange: (open: boolean) => void
  onConfirm: (removeBg: boolean) => void
}

export function BackgroundRemovalPrompt({
  open,
  isProcessing,
  progress,
  onOpenChange,
  onConfirm,
}: BackgroundRemovalPromptProps) {
  return (
    <Dialog open={open} onOpenChange={isProcessing ? undefined : onOpenChange}>
      <DialogContent overlayClassName="z-[150] !bg-black/40 !backdrop-blur-md supports-[backdrop-filter]:!backdrop-blur-md" className="z-[151]">
        <DialogHeader>
          <DialogTitle>Remove Background?</DialogTitle>
          <DialogDescription>
            Would you like to automatically remove the background from this image?
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" disabled={isProcessing} onClick={() => onConfirm(false)}>
            No, keep background
          </Button>
          <Button type="button" className="bg-[#ED1648] text-white hover:bg-[#d91442]" disabled={isProcessing} onClick={() => onConfirm(true)}>
            {isProcessing ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : null}
            {isProcessing && progress !== null ? `Removing... ${progress}%` : "Yes, remove background"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
