import { useVirtualizer, type Virtualizer } from '@tanstack/react-virtual'
import { useLayoutEffect, useState } from 'react'

// px-1 rows and gap-1 between tiles
const ROW_PADDING = 8
const TILE_GAP = 4

interface VirtualGridOptions {
  count: number
  minWidth: number
  maxColumns: number
  rowHeight: (columnWidth: number) => number
}

export interface VirtualGrid {
  ref: (element: HTMLDivElement | null) => void
  element: HTMLDivElement | null
  columns: number
  columnWidth: number
  rowHeight: number
  virtualizer: Virtualizer<HTMLDivElement, Element>
}

export function useVirtualGrid({
  count,
  minWidth,
  maxColumns,
  rowHeight,
}: VirtualGridOptions): VirtualGrid {
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  const [space, setSpace] = useState(0)

  useLayoutEffect(() => {
    if (!element) return
    // a hidden grid measures 0 so keep the last layout
    const measure = () => {
      if (element.clientWidth)
        setSpace(Math.max(element.clientWidth - ROW_PADDING, 0))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [element])

  const columns = Math.min(
    maxColumns,
    Math.max(1, Math.floor((space + TILE_GAP) / (minWidth + TILE_GAP))),
  )
  const columnWidth = Math.max((space - TILE_GAP * (columns - 1)) / columns, 0)
  const height = rowHeight(columnWidth)
  const virtualizer = useVirtualizer({
    count: Math.ceil(count / columns),
    getScrollElement: () => element,
    estimateSize: () => height,
    overscan: 2,
  })

  useLayoutEffect(() => {
    if (height) virtualizer.measure()
  }, [virtualizer, height])

  return {
    ref: setElement,
    element,
    columns,
    columnWidth,
    rowHeight: height,
    virtualizer,
  }
}
