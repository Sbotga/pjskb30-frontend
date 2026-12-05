import {
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
} from 'react'
import { SliderField } from '@/components/option-fields'
import { useElementWidth } from '@/hooks/use-element-width'
import { largestCrop } from '@/lib/backgrounds'
import type { CropRect } from '@/stores/image-options'

const MAX_ZOOM = 4
const MAX_HEIGHT = 480
const NUDGE = 0.02

interface ImageCropperProps {
  image: HTMLImageElement
  aspect: number
  crop: CropRect
  onChange: (crop: CropRect) => void
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max)

export function ImageCropper({
  image,
  aspect,
  crop,
  onChange,
}: ImageCropperProps) {
  const frameRef = useRef<HTMLDivElement>(null)
  const width = useElementWidth(frameRef)
  const iw = image.naturalWidth
  const ih = image.naturalHeight
  const k = width
    ? Math.min(width / iw, Math.min(window.innerHeight * 0.5, MAX_HEIGHT) / ih)
    : 0
  const largest = largestCrop(iw, ih, aspect)
  const zoom = largest.w / (crop.w * iw)

  const place = (cx: number, cy: number, w: number): CropRect => {
    const h = w / aspect
    return {
      x: clamp(cx - w / 2, 0, iw - w) / iw,
      y: clamp(cy - h / 2, 0, ih - h) / ih,
      w: w / iw,
      h: h / ih,
    }
  }
  const centre = (from: CropRect = crop) => ({
    cx: (from.x + from.w / 2) * iw,
    cy: (from.y + from.h / 2) * ih,
  })
  const setZoom = (next: number) => {
    const { cx, cy } = centre()
    onChange(place(cx, cy, largest.w / clamp(next, 1, MAX_ZOOM)))
  }
  const move = (dx: number, dy: number, from: CropRect = crop) => {
    const { cx, cy } = centre(from)
    onChange(place(cx + dx, cy + dy, from.w * iw))
  }

  const latest = useRef({ zoom, setZoom })
  latest.current = { zoom, setZoom }
  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const { zoom, setZoom } = latest.current
      setZoom(zoom * Math.exp(-event.deltaY * 0.002))
    }
    frame.addEventListener('wheel', onWheel, { passive: false })
    return () => frame.removeEventListener('wheel', onWheel)
  }, [])

  const drag = useRef<{ x: number; y: number; crop: CropRect } | null>(null)
  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, crop }
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const start = drag.current
    if (!start || !k) return
    move(
      (event.clientX - start.x) / k,
      (event.clientY - start.y) / k,
      start.crop,
    )
  }
  const onPointerUp = () => {
    drag.current = null
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = NUDGE * Math.max(iw, ih)
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const delta = moves[event.key]
    if (delta) move(...delta)
    else if (event.key === '+' || event.key === '=') setZoom(zoom * 1.1)
    else if (event.key === '-') setZoom(zoom / 1.1)
    else return
    event.preventDefault()
  }

  return (
    <div className='grid gap-3'>
      <div
        ref={frameRef}
        className='flex w-full justify-center'
        style={{ height: k ? ih * k : MAX_HEIGHT / 2 }}
      >
        {k > 0 && (
          <div
            className='relative touch-none overflow-hidden rounded-md select-none'
            style={{ width: iw * k, height: ih * k }}
          >
            <img
              src={image.src}
              alt=''
              draggable={false}
              className='size-full'
            />
            <button
              type='button'
              aria-label='Crop area: drag it or use the arrow keys to move, + and - to zoom'
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onKeyDown={onKeyDown}
              className='absolute cursor-move shadow-[0_0_0_9999px_rgb(0_0_0/0.55)] outline-2 -outline-offset-2 outline-white focus-visible:outline-primary'
              style={{
                left: crop.x * iw * k,
                top: crop.y * ih * k,
                width: crop.w * iw * k,
                height: crop.h * ih * k,
              }}
            >
              <span className='pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3'>
                {Array.from({ length: 9 }, (_, i) => (
                  <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: fixed grid of guide cells
                    key={i}
                    className='border-white/30 [&:nth-child(-n+6)]:border-b [&:not(:nth-child(3n))]:border-r'
                  />
                ))}
              </span>
            </button>
          </div>
        )}
      </div>
      <SliderField
        label='Zoom'
        disabled={false}
        value={Number(zoom.toFixed(2))}
        min={1}
        max={MAX_ZOOM}
        step={0.05}
        format={(value) => `${value.toFixed(2)}×`}
        onChange={setZoom}
      />
    </div>
  )
}
