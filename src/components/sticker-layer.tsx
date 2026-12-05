import { RotateCw, X } from 'lucide-react'
import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
} from 'react'
import { cn } from '@/lib/utils'
import { type Sticker, sourceKey, useStickers } from '@/stores/stickers'

type Gesture = 'move' | 'resize' | 'rotate'

const MIN_WIDTH = 0.02
const MAX_WIDTH = 3
const SNAP_DEGREES = 5

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max)

function snapRotation(degrees: number): number {
  const normalized = ((degrees % 360) + 360) % 360
  const nearest = Math.round(normalized / 45) * 45
  return Math.abs(normalized - nearest) <= SNAP_DEGREES
    ? nearest % 360
    : normalized
}

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

interface StickerLayerProps {
  imageWidth: number
  imageHeight: number
  images: ReadonlyMap<string, HTMLImageElement>
}

export function StickerLayer({
  imageWidth,
  imageHeight,
  images,
}: StickerLayerProps) {
  const layer = useRef<HTMLDivElement>(null)
  const stickers = useStickers((s) => s.stickers)
  const selected = useStickers((s) => s.selected)
  const select = useStickers((s) => s.select)
  const remove = useStickers((s) => s.remove)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!selected || isTyping(event.target)) return
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault()
        remove(selected)
      } else if (event.key === 'Escape') select(null)
    }
    const onPointer = (event: PointerEvent) => {
      if (
        event.target instanceof Element &&
        !event.target.closest('[data-sticker]')
      ) {
        select(null)
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer, true)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer, true)
    }
  }, [selected, select, remove])

  if (!imageWidth || !imageHeight) return null

  return (
    <div ref={layer} className='pointer-events-none absolute inset-0'>
      {stickers.map((sticker) => (
        <StickerBox
          key={sticker.id}
          sticker={sticker}
          src={images.get(sourceKey(sticker.source))?.src}
          heightRatio={
            (sticker.width * sticker.aspect * imageWidth) / imageHeight
          }
          selected={sticker.id === selected}
          layer={layer}
        />
      ))}
    </div>
  )
}

interface StickerBoxProps {
  sticker: Sticker
  src: string | undefined
  heightRatio: number
  selected: boolean
  layer: React.RefObject<HTMLDivElement | null>
}

function StickerBox({
  sticker,
  src,
  heightRatio,
  selected,
  layer,
}: StickerBoxProps) {
  const select = useStickers((s) => s.select)
  const change = useStickers((s) => s.change)
  const remove = useStickers((s) => s.remove)

  const begin = (event: ReactPointerEvent<HTMLElement>, gesture: Gesture) => {
    const bounds = layer.current?.getBoundingClientRect()
    if (!bounds || event.button !== 0) return
    event.stopPropagation()
    event.preventDefault()
    select(sticker.id)
    const target = event.currentTarget
    target.setPointerCapture(event.pointerId)
    const start = { x: event.clientX, y: event.clientY }
    const center = {
      x: bounds.left + sticker.x * bounds.width,
      y: bounds.top + sticker.y * bounds.height,
    }
    const startDistance = Math.max(
      Math.hypot(start.x - center.x, start.y - center.y),
      1,
    )

    const onMove = (move: PointerEvent) => {
      if (gesture === 'move') {
        change(sticker.id, {
          x: clamp(sticker.x + (move.clientX - start.x) / bounds.width, 0, 1),
          y: clamp(sticker.y + (move.clientY - start.y) / bounds.height, 0, 1),
        })
      } else if (gesture === 'resize') {
        const distance = Math.hypot(
          move.clientX - center.x,
          move.clientY - center.y,
        )
        change(sticker.id, {
          width: clamp(
            (sticker.width * distance) / startDistance,
            MIN_WIDTH,
            MAX_WIDTH,
          ),
        })
      } else {
        const angle = Math.atan2(
          move.clientY - center.y,
          move.clientX - center.x,
        )
        change(sticker.id, {
          rotation: snapRotation((angle * 180) / Math.PI + 90),
        })
      }
    }
    const onEnd = () => {
      target.removeEventListener('pointermove', onMove)
      target.removeEventListener('pointerup', onEnd)
      target.removeEventListener('pointercancel', onEnd)
    }
    target.addEventListener('pointermove', onMove)
    target.addEventListener('pointerup', onEnd)
    target.addEventListener('pointercancel', onEnd)
  }

  const style: CSSProperties = {
    left: `${(sticker.x - sticker.width / 2) * 100}%`,
    top: `${(sticker.y - heightRatio / 2) * 100}%`,
    width: `${sticker.width * 100}%`,
    height: `${heightRatio * 100}%`,
    transform: `rotate(${sticker.rotation}deg)`,
  }

  return (
    <div
      data-sticker
      className={cn(
        'pointer-events-auto absolute outline-primary',
        selected && 'outline-2',
      )}
      style={style}
    >
      <button
        type='button'
        aria-label='Inserted image'
        aria-pressed={selected}
        className='block size-full cursor-move touch-none'
        onPointerDown={(event) => begin(event, 'move')}
        onFocus={() => select(sticker.id)}
      >
        {src && (
          <img
            src={src}
            alt=''
            draggable={false}
            className='size-full select-none'
          />
        )}
      </button>
      {selected && (
        <>
          <button
            type='button'
            aria-label='Rotate'
            className='absolute -top-7 left-1/2 flex size-5 -translate-x-1/2 cursor-grab items-center justify-center rounded-full border bg-background text-foreground shadow-sm'
            onPointerDown={(event) => begin(event, 'rotate')}
          >
            <RotateCw className='size-3' />
          </button>
          <button
            type='button'
            aria-label='Resize'
            className='absolute -right-1.5 -bottom-1.5 size-3 cursor-nwse-resize rounded-full border-2 border-primary bg-background'
            onPointerDown={(event) => begin(event, 'resize')}
          />
          <button
            type='button'
            aria-label='Remove image'
            className='absolute -top-2.5 -right-2.5 flex size-5 items-center justify-center rounded-full bg-destructive text-white shadow-sm'
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => remove(sticker.id)}
          >
            <X className='size-3' />
          </button>
        </>
      )}
    </div>
  )
}
