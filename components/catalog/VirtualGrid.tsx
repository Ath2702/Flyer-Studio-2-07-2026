"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import type { ReactNode } from "react"

import { calculateVirtualGridWindow } from "@/lib/virtual-grid"
import { cn } from "@/lib/utils"

interface VirtualGridProps<T> {
  items: T[]
  minItemWidth: number
  rowHeight: number
  gap?: number
  overscanRows?: number
  className?: string
  gridClassName?: string
  onEndReached?: () => void
  endReachedMargin?: number
  endContent?: ReactNode
  getKey: (item: T) => string
  renderItem: (item: T, index: number) => ReactNode
}

export function VirtualGrid<T>({
  items,
  minItemWidth,
  rowHeight,
  gap = 12,
  overscanRows = 2,
  className,
  gridClassName,
  onEndReached,
  endReachedMargin = 480,
  endContent,
  getKey,
  renderItem,
}: VirtualGridProps<T>) {
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const [viewport, setViewport] = useState({ width: 0, height: 0, scrollTop: 0 })

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return

    const update = () => {
      setViewport({
        width: scroller.clientWidth,
        height: scroller.clientHeight,
        scrollTop: scroller.scrollTop,
      })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [])

  const columnCount = Math.max(1, Math.floor((viewport.width + gap) / (minItemWidth + gap)))
  const window = useMemo(
    () =>
      calculateVirtualGridWindow({
        itemCount: items.length,
        columnCount,
        rowHeight,
        viewportHeight: viewport.height,
        scrollTop: viewport.scrollTop,
        overscanRows,
      }),
    [columnCount, items.length, overscanRows, rowHeight, viewport.height, viewport.scrollTop]
  )
  const visibleItems = items.slice(window.startIndex, window.endIndex)

  return (
    <div
      ref={scrollerRef}
      className={cn("max-h-[calc(100vh-260px)] min-h-[360px] overflow-auto pr-1", className)}
      onScroll={(event) => {
        const target = event.currentTarget
        setViewport({
          width: target.clientWidth,
          height: target.clientHeight,
          scrollTop: target.scrollTop,
        })
        if (onEndReached) {
          const remaining = target.scrollHeight - target.scrollTop - target.clientHeight
          if (remaining <= endReachedMargin) onEndReached()
        }
      }}
    >
      <div style={{ height: window.totalHeight, position: "relative" }}>
        <div
          className={cn("grid content-start", gridClassName)}
          style={{
            gap,
            gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
            transform: `translateY(${window.paddingTop}px)`,
          }}
        >
          {visibleItems.map((item, index) => (
            <div key={getKey(item)}>{renderItem(item, window.startIndex + index)}</div>
          ))}
        </div>
      </div>
      {endContent}
    </div>
  )
}
