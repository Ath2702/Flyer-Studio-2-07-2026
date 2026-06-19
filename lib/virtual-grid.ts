export interface VirtualGridWindowInput {
  itemCount: number
  columnCount: number
  rowHeight: number
  viewportHeight: number
  scrollTop: number
  overscanRows?: number
}

export interface VirtualGridWindow {
  startIndex: number
  endIndex: number
  startRow: number
  endRow: number
  paddingTop: number
  paddingBottom: number
  totalHeight: number
}

export function calculateVirtualGridWindow({
  itemCount,
  columnCount,
  rowHeight,
  viewportHeight,
  scrollTop,
  overscanRows = 2,
}: VirtualGridWindowInput): VirtualGridWindow {
  const safeCount = Math.max(0, itemCount)
  const safeColumns = Math.max(1, columnCount)
  const safeRowHeight = Math.max(1, rowHeight)
  const rowCount = Math.ceil(safeCount / safeColumns)
  const visibleStartRow = Math.floor(Math.max(0, scrollTop) / safeRowHeight)
  const visibleEndRow = Math.ceil((Math.max(0, scrollTop) + Math.max(0, viewportHeight)) / safeRowHeight)
  const startRow = Math.max(0, visibleStartRow - overscanRows)
  const endRow = Math.min(rowCount, visibleEndRow + overscanRows)
  const startIndex = Math.min(safeCount, startRow * safeColumns)
  const endIndex = Math.min(safeCount, endRow * safeColumns)
  const paddingTop = startRow * safeRowHeight
  const totalHeight = rowCount * safeRowHeight
  const renderedHeight = Math.ceil((endIndex - startIndex) / safeColumns) * safeRowHeight

  return {
    startIndex,
    endIndex,
    startRow,
    endRow,
    paddingTop,
    paddingBottom: Math.max(0, totalHeight - paddingTop - renderedHeight),
    totalHeight,
  }
}
