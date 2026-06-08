"use client"

import { useEffect, useRef, useState } from "react"

import { cn } from "@/lib/utils"

interface EditableTextProps {
  regionId: string
  value: string
  className?: string
  onSave?: (regionId: string, value: string) => void
}

export function EditableText({ regionId, value, className, onSave }: EditableTextProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)

  useEffect(() => {
    setDraft(value)
    if (ref.current && ref.current.textContent !== value) {
      ref.current.textContent = value
    }
  }, [value])

  function commit() {
    const nextValue = draft.trim() || value
    setEditing(false)
    onSave?.(regionId, nextValue)
  }

  return (
    <span
      ref={ref}
      role={onSave ? "textbox" : undefined}
      tabIndex={onSave ? 0 : undefined}
      contentEditable={Boolean(onSave && editing)}
      suppressContentEditableWarning
      className={cn("cursor-text border-b border-dashed outline-none focus:border-solid focus:ring-2 focus:ring-white/40", className)}
      onClick={() => setEditing(Boolean(onSave))}
      onFocus={() => setEditing(Boolean(onSave))}
      onInput={(event) => setDraft(event.currentTarget.textContent ?? "")}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault()
          ref.current?.blur()
        }
        if (event.key === "Escape") {
          event.preventDefault()
          if (ref.current) {
            ref.current.textContent = value
          }
          setDraft(value)
          setEditing(false)
        }
      }}
    >
      {value}
    </span>
  )
}
