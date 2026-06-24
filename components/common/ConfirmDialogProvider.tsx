"use client"

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react"
import { XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

export interface ConfirmOptions {
  title: string
  description?: ReactNode
  confirmText?: string
  cancelText?: string
  variant?: "default" | "destructive"
}

type Resolver = (value: boolean) => void

interface ConfirmContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>
}

const ConfirmContext = createContext<ConfirmContextValue | null>(null)

export function ConfirmDialogProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const resolverRef = useRef<Resolver | null>(null)

  const confirm = useCallback((opts: ConfirmOptions) => {
    setOptions(opts)
    setOpen(true)
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve
    })
  }, [])

  function settle(result: boolean) {
    setOpen(false)
    resolverRef.current?.(result)
    resolverRef.current = null
  }

  const variant = options?.variant ?? "default"
  const confirmLabel = options?.confirmText ?? "Confirm"
  const cancelLabel = options?.cancelText ?? "Cancel"

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      <AlertDialog
        open={open}
        onOpenChange={(next) => {
          if (!next) settle(false)
          setOpen(next)
        }}
      >
        <AlertDialogContent className="overflow-hidden border border-border/80 bg-popover/95 p-0 shadow-2xl shadow-black/40 supports-backdrop-filter:backdrop-blur-xl">
          <button
            type="button"
            onClick={() => settle(false)}
            className="absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-[8px] text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Close confirmation"
          >
            <XIcon className="size-4" aria-hidden />
          </button>
          <AlertDialogHeader className="gap-3 px-5 pb-4 pt-5">
            <AlertDialogTitle className="pr-8 text-lg font-black tracking-normal text-foreground">{options?.title ?? ""}</AlertDialogTitle>
            {options?.description ? (
              <AlertDialogDescription className="text-sm leading-6 text-muted-foreground">{options.description}</AlertDialogDescription>
            ) : null}
          </AlertDialogHeader>
          <AlertDialogFooter className="mx-0 mb-0 flex-col-reverse gap-2 rounded-none border-t border-border/80 bg-muted/35 px-5 py-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" className="h-9" onClick={() => settle(false)}>
              {cancelLabel}
            </Button>
            <Button
              type="button"
              variant={variant === "destructive" ? "destructive" : "default"}
              className={variant === "destructive" ? "h-9 bg-[#ED1648] text-white hover:bg-[#d81240]" : "h-9"}
              onClick={() => settle(true)}
            >
              {confirmLabel}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfirmContext.Provider>
  )
}

export function useConfirm(): (options: ConfirmOptions) => Promise<boolean> {
  const ctx = useContext(ConfirmContext)
  if (!ctx) {
    // Fallback to native confirm if provider isn't mounted (e.g. tests).
    return (options) => Promise.resolve(window.confirm(options.title))
  }
  return ctx.confirm
}
