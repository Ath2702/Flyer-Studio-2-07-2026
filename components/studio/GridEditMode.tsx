"use client"

import { Rnd } from "react-rnd"

import { cn } from "@/lib/utils"
import type { Flyer } from "@/lib/types"

interface GridEditModeProps {
  flyer: Flyer
  onChange: (flyer: Flyer) => void
}

const gridWidth = 252
const gridHeight = 320
const columns = 12
const rowHeight = 20
const colWidth = gridWidth / columns

export function GridEditMode({ flyer, onChange }: GridEditModeProps) {
  const cells =
    flyer.grid_layout?.cells ??
    flyer.product_states.map((state, index) => ({
      productId: state.productId,
      x: (index % 2) * 6,
      y: Math.floor(index / 2) * 4,
      w: 6,
      h: 4,
    }))

  function updateCell(productId: string, next: { x: number; y: number; w: number; h: number }) {
    onChange({
      ...flyer,
      grid_layout: {
        mode: "grid",
        cells: cells.map((cell) => (cell.productId === productId ? { productId, ...next } : cell)),
      },
    })
  }

  return (
    <div className="grid gap-3">
      <div
        className="relative overflow-hidden rounded-[8px] border bg-muted/40"
        style={{
          width: gridWidth,
          height: gridHeight,
          backgroundImage:
            "linear-gradient(to right, hsl(var(--border)) 1px, transparent 1px), linear-gradient(to bottom, hsl(var(--border)) 1px, transparent 1px)",
          backgroundSize: `${colWidth}px ${rowHeight}px`,
        }}
      >
        {cells.map((cell, index) => (
          <Rnd
            key={cell.productId}
            bounds="parent"
            dragGrid={[colWidth, rowHeight]}
            resizeGrid={[colWidth, rowHeight]}
            size={{ width: cell.w * colWidth, height: cell.h * rowHeight }}
            position={{ x: cell.x * colWidth, y: cell.y * rowHeight }}
            minWidth={colWidth * 3}
            minHeight={rowHeight * 3}
            onDragStop={(_, data) =>
              updateCell(cell.productId, {
                ...cell,
                x: Math.round(data.x / colWidth),
                y: Math.round(data.y / rowHeight),
              })
            }
            onResizeStop={(_, __, ref, ___, position) =>
              updateCell(cell.productId, {
                x: Math.round(position.x / colWidth),
                y: Math.round(position.y / rowHeight),
                w: Math.max(3, Math.round(ref.offsetWidth / colWidth)),
                h: Math.max(3, Math.round(ref.offsetHeight / rowHeight)),
              })
            }
          >
            <div
              className={cn(
                "flex h-full items-center justify-center rounded-[8px] border border-primary/40 bg-primary/15 text-xs font-black text-primary shadow-sm",
                index === 0 && "bg-primary text-primary-foreground"
              )}
            >
              {index + 1}
            </div>
          </Rnd>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Drag or resize cells; positions snap to a 12-column grid.</p>
    </div>
  )
}
