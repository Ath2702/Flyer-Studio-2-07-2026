"use client"

import type { CSSProperties } from "react"

const WATERMARK_TEXT = "CREATED WITH FLYER STUDIYO"
const WATERMARK_CELLS = Array.from({ length: 30 }, (_, index) => index)

const patternStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(360px, 1fr))",
  gridAutoRows: "170px",
  width: "170%",
  minHeight: "142%",
  transform: "translate(-50%, -50%) rotate(-26deg)",
  columnGap: "54px",
  rowGap: "30px",
} satisfies CSSProperties

const textStyle = {
  color: "rgba(45, 51, 64, 0.24)",
  fontSize: "26px",
  fontWeight: 900,
  letterSpacing: "0.11em",
  lineHeight: 1.1,
  textShadow: "0 1px 0 rgba(255, 255, 255, 0.72), 0 -1px 0 rgba(255, 255, 255, 0.5)",
  WebkitTextStroke: "0.35px rgba(255, 255, 255, 0.45)",
} satisfies CSSProperties

export function FlyerWatermark({ visible }: { visible: boolean }) {
  if (!visible) return null

  return (
    <div
      data-testid="flyer-watermark"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[45] select-none overflow-hidden"
    >
      <div data-testid="flyer-watermark-pattern" className="absolute left-1/2 top-1/2" style={patternStyle}>
        {WATERMARK_CELLS.map((index) => (
          <span
            key={index}
            data-testid="flyer-watermark-text"
            className="select-none whitespace-nowrap text-center uppercase"
            style={textStyle}
          >
            {WATERMARK_TEXT}
          </span>
        ))}
      </div>
    </div>
  )
}
