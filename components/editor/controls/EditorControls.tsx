"use client"

import type { ReactNode } from "react"

import { Card } from "@/components/ui/card"
import { LabeledSlider } from "@/components/editor/controls/LabeledSlider"
import { SegmentedToggle } from "@/components/editor/controls/SegmentedToggle"
import { Toggle } from "@/components/editor/controls/Toggle"

interface EditorControlSectionProps {
  title: ReactNode
  description?: string
  children: ReactNode
}

export function EditorControlSection({ title, description, children }: EditorControlSectionProps) {
  return (
    <Card className="gap-4 rounded-lg p-4">
      <div className="grid gap-1">
        {typeof title === "string" ? <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</div> : title}
        {description ? <p className="text-xs leading-5 text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </Card>
  )
}

export const EditorToggleControl = Toggle
export const EditorSegmentedControl = SegmentedToggle
export const EditorSliderControl = LabeledSlider
