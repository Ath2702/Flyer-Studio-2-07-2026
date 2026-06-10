"use client"

import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"

interface EditDateModalProps {
  open: boolean
  value: string
  onOpenChange: (open: boolean) => void
  onSave: (text: string) => void
}

export function EditDateModal({ open, value, onOpenChange, onSave }: EditDateModalProps) {
  const [text, setText] = useState(value)

  useEffect(() => {
    if (open) setText(value)
  }, [open, value])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Edit Date Range</DialogTitle>
        </DialogHeader>
        <Input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="e.g. 10 Jun - 17 Jun 2025"
          className="h-11 text-base"
          autoFocus
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              onSave(text)
              onOpenChange(false)
            }}
          >
            ✓ Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
