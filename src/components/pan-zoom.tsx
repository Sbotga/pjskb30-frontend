import { Minus, Plus } from 'lucide-react'
import {
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface View {
  zoom: number
  cx: number
  cy: number
}

interface Placed {
  zoom: number
  x: number
  y: number
}

interface Point {
  x: number
  y: number
}

const PADDING = 16
const CONTROLS_SPACE = 60
const OVERSCROLL = 96
const STEP = 1.25
const SETTLE_MS = 200
const FIT_VIEW: View = { zoom: 1, cx: 0.5, cy: 0.5 }

const distance = (a: Point, b: Point): number =>
  Math.hypot(a.x - b.x, a.y - b.y)

const clampTo = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max)

const TAP_SLOP = 6

interface PanZoomProps {
  contentWidth: number
  contentHeight: number
  resetKey: number
  onTap?: (point: Point) => void
  overlay?: ReactNode
  controls?: ReactNode
  onDetail?: (detail: number) => void
  children: ReactNode
}

export function PanZoom({
  contentWidth,
  contentHeight,
  resetKey,
  onTap,
  overlay,
  controls,
  onDetail,
  children,
}: PanZoomProps) {
  const ref = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const tap = useRef<Point | null>(null)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const [view, setView] = useState<View>(FIT_VIEW)
  const [content, setContent] = useState({
    contentWidth,
    contentHeight,
    resetKey,
  })
  const [dragging, setDragging] = useState(false)
  const pointers = useRef(new Map<number, Point>())
  const pinch = useRef<{ distance: number; zoom: number } | null>(null)

  if (
    content.contentWidth !== contentWidth ||
    content.contentHeight !== contentHeight ||
    content.resetKey !== resetKey
  ) {
    setContent({ contentWidth, contentHeight, resetKey })
    setView(FIT_VIEW)
  }

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setBox((prev) =>
        prev.width === width && prev.height === height
          ? prev
          : { width, height },
      )
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const fit =
    contentWidth && contentHeight && box.width && box.height
      ? Math.max(
          Math.min(
            (box.width - PADDING * 2) / contentWidth,
            (box.height - PADDING - CONTROLS_SPACE) / contentHeight,
          ),
          0,
        )
      : 0
  const fitWidth = contentWidth * fit
  const fitHeight = contentHeight * fit
  const nativeZoom = fit ? 1 / (fit * window.devicePixelRatio) : 1
  const maxZoom = Math.max(nativeZoom * 2, 2)

  const place = useCallback(
    ({ zoom: target, cx, cy }: View): Placed => {
      const zoom = clampTo(target, 1, maxZoom)
      const axis = (
        center: number,
        size: number,
        span: number,
        before: number,
        after: number,
      ) => {
        const scaled = size * zoom
        const area = span - before - after
        return (
          before +
          (scaled <= area
            ? (area - scaled) / 2
            : clampTo(
                area / 2 - center * scaled,
                area - scaled - OVERSCROLL,
                OVERSCROLL,
              ))
        )
      }
      return {
        zoom,
        x: axis(cx, fitWidth, box.width, PADDING, PADDING),
        y: axis(cy, fitHeight, box.height, PADDING, CONTROLS_SPACE),
      }
    },
    [maxZoom, fitWidth, fitHeight, box],
  )

  const toView = useCallback(
    ({ zoom, x, y }: Placed): View => {
      if (!fitWidth || !fitHeight) return FIT_VIEW
      const middle = PADDING + (box.height - PADDING - CONTROLS_SPACE) / 2
      const placed = place({
        zoom,
        cx: (box.width / 2 - x) / (fitWidth * zoom),
        cy: (middle - y) / (fitHeight * zoom),
      })
      return {
        zoom: placed.zoom,
        cx: (box.width / 2 - placed.x) / (fitWidth * placed.zoom),
        cy: (middle - placed.y) / (fitHeight * placed.zoom),
      }
    },
    [place, fitWidth, fitHeight, box],
  )

  const placed = place(view)
  // phones leave pinch zoom out of devicePixelRatio
  const [pageZoom, setPageZoom] = useState(
    () => window.visualViewport?.scale ?? 1,
  )

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const onResize = () => setPageZoom(viewport.scale)
    viewport.addEventListener('resize', onResize)
    return () => viewport.removeEventListener('resize', onResize)
  }, [])
  const [laidOut, setLaidOut] = useState(1)

  useEffect(() => {
    const timer = window.setTimeout(() => setLaidOut(placed.zoom), SETTLE_MS)
    return () => window.clearTimeout(timer)
  }, [placed.zoom])

  useEffect(() => {
    if (fit) onDetail?.(fit * placed.zoom * window.devicePixelRatio * pageZoom)
  }, [fit, placed.zoom, pageZoom, onDetail])

  const zoomAt = useCallback(
    (point: Point, target: (zoom: number) => number) =>
      setView((v) => {
        const from = place(v)
        const zoom = clampTo(target(from.zoom), 1, maxZoom)
        const k = zoom / from.zoom
        return toView({
          zoom,
          x: point.x - (point.x - from.x) * k,
          y: point.y - (point.y - from.y) * k,
        })
      }),
    [place, toView, maxZoom],
  )

  const local = (clientX: number, clientY: number): Point => {
    const rect = ref.current?.getBoundingClientRect()
    return { x: clientX - (rect?.left ?? 0), y: clientY - (rect?.top ?? 0) }
  }

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const rect = el.getBoundingClientRect()
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
      const factor = Math.exp(-delta * (event.ctrlKey ? 0.01 : 0.002))
      zoomAt(
        { x: event.clientX - rect.left, y: event.clientY - rect.top },
        (zoom) => zoom * factor,
      )
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    })
    tap.current =
      pointers.current.size === 1
        ? { x: event.clientX, y: event.clientY }
        : null
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { distance: distance(a, b), zoom: placed.zoom }
    }
    setDragging(true)
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(event.pointerId)
    if (!previous) return
    const next = { x: event.clientX, y: event.clientY }
    pointers.current.set(event.pointerId, next)
    if (tap.current && distance(tap.current, next) > TAP_SLOP)
      tap.current = null
    const start = pinch.current
    if (pointers.current.size === 2 && start) {
      const [a, b] = [...pointers.current.values()]
      const middle = local((a.x + b.x) / 2, (a.y + b.y) / 2)
      zoomAt(middle, () => (start.zoom * distance(a, b)) / start.distance)
    } else if (pointers.current.size === 1) {
      setView((v) => {
        const from = place(v)
        return toView({
          ...from,
          x: from.x + next.x - previous.x,
          y: from.y + next.y - previous.y,
        })
      })
    }
  }

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const bounds = contentRef.current?.getBoundingClientRect()
    if (
      event.type === 'pointerup' &&
      tap.current &&
      pointers.current.size === 1 &&
      bounds &&
      bounds.width > 0
    ) {
      onTap?.({
        x: (event.clientX - bounds.left) / bounds.width,
        y: (event.clientY - bounds.top) / bounds.height,
      })
    }
    tap.current = null
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) pinch.current = null
    if (pointers.current.size === 0) setDragging(false)
  }

  const center = (): Point => ({ x: box.width / 2, y: box.height / 2 })
  const reset = () => setView(FIT_VIEW)

  return (
    <div
      ref={ref}
      role='application'
      aria-label='Image viewer'
      className={cn(
        'relative size-full touch-none overflow-hidden select-none',
        placed.zoom > 1 && (dragging ? 'cursor-grabbing' : 'cursor-grab'),
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div
        ref={contentRef}
        className={cn(
          'absolute top-0 left-0 origin-top-left shadow-lg will-change-transform',
          !fit && 'invisible',
        )}
        style={{
          width: fitWidth * laidOut,
          height: fitHeight * laidOut,
          transform: `translate(${placed.x}px, ${placed.y}px) scale(${placed.zoom / laidOut})`,
        }}
      >
        {children}
      </div>
      {overlay && fit > 0 && (
        <div
          className='pointer-events-none absolute top-0 left-0 will-change-transform'
          style={{
            width: fitWidth * placed.zoom,
            height: fitHeight * placed.zoom,
            transform: `translate(${Math.round(placed.x)}px, ${Math.round(placed.y)}px)`,
          }}
        >
          {overlay}
        </div>
      )}
      {controls && (
        <div
          role='toolbar'
          aria-label='Viewer options'
          className='absolute bottom-3 left-3 flex items-center gap-1 rounded-lg border bg-background/95 p-1 shadow-sm'
          onPointerDown={(event) => event.stopPropagation()}
        >
          {controls}
        </div>
      )}
      <div
        role='toolbar'
        aria-label='Zoom'
        className='absolute right-3 bottom-3 flex items-center gap-1 rounded-lg border bg-background/95 p-1 shadow-sm'
        onPointerDown={(event) => event.stopPropagation()}
      >
        <Button
          variant='ghost'
          size='icon-sm'
          aria-label='Zoom out'
          onClick={() => zoomAt(center(), (zoom) => zoom / STEP)}
        >
          <Minus />
        </Button>
        <Button
          variant='ghost'
          size='sm'
          className='w-16 tabular-nums'
          title='Fit to view'
          onClick={reset}
        >
          {Math.round((placed.zoom / nativeZoom) * 100)}%
        </Button>
        <Button
          variant='ghost'
          size='icon-sm'
          aria-label='Zoom in'
          onClick={() => zoomAt(center(), (zoom) => zoom * STEP)}
        >
          <Plus />
        </Button>
      </div>
    </div>
  )
}
