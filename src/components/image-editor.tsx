import {
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ImagePlus,
  Maximize,
} from 'lucide-react'
import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { toast } from 'sonner'
import { ExportDialog, type RenderExport } from '@/components/export-dialog'
import { FullscreenView } from '@/components/fullscreen-view'
import { InsertImageDialog } from '@/components/insert-image-dialog'
import { PanZoom } from '@/components/pan-zoom'
import { StickerLayer } from '@/components/sticker-layer'
import { Button } from '@/components/ui/button'
import { type DrawnImage, SCALE } from '@/draw/b30'
import { drawStickers } from '@/draw/stickers'
import { useCompactLayout } from '@/hooks/use-compact-layout'
import { useStickerImages } from '@/hooks/use-sticker-images'
import {
  canvasToBlob,
  FRAME_MS,
  GIF_FRAMES,
  QUALITY_SCALES,
  renderGif,
} from '@/lib/export'
import { cn } from '@/lib/utils'
import { useImageOptions } from '@/stores/image-options'
import { useSettings } from '@/stores/settings'
import { type Sticker, useStickers } from '@/stores/stickers'

interface CanvasSize {
  width: number
  height: number
}

export interface ImagePoint {
  x: number
  y: number
}

export interface StillImage<L extends DrawnImage> {
  canvas: HTMLCanvasElement
  layout: L
}

export type Animate<L extends DrawnImage> = (
  target: HTMLCanvasElement,
  still: HTMLCanvasElement,
  layout: L,
  phase: number,
) => void

const MIN_PREVIEW_SCALE = 0.5
const MAX_PREVIEW_SCALE = 4
// mobile safari caps canvases at 4096x4096
const MAX_PREVIEW_PIXELS = 16_000_000
const DETAIL_MARGIN = 1.2
const DETAIL_SETTLE_MS = 200

function previewScaleFor(detail: number, size: CanvasSize): number {
  if (!detail || !size.width || !size.height) return 1
  const cap = Math.min(
    MAX_PREVIEW_SCALE,
    Math.sqrt(MAX_PREVIEW_PIXELS / (size.width * size.height)),
  )
  const wanted = Math.ceil(SCALE * detail * DETAIL_MARGIN * 4) / 4
  return Math.min(cap, Math.max(MIN_PREVIEW_SCALE, wanted))
}

export interface ImageEditorState {
  previewScale: number
  size: CanvasSize
  setSize: Dispatch<SetStateAction<CanvasSize>>
  onDetail: (detail: number) => void
  fullscreen: boolean
  setFullscreen: Dispatch<SetStateAction<boolean>>
}

export function useImageEditor(): ImageEditorState {
  const [size, setSize] = useState<CanvasSize>({ width: 0, height: 0 })
  const [detail, setDetail] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)
  const detailTimer = useRef(0)

  const onDetail = useCallback((detail: number) => {
    window.clearTimeout(detailTimer.current)
    detailTimer.current = window.setTimeout(
      () => setDetail(detail),
      DETAIL_SETTLE_MS,
    )
  }, [])
  useEffect(() => () => window.clearTimeout(detailTimer.current), [])

  return {
    previewScale: previewScaleFor(detail, size),
    size,
    setSize,
    onDetail,
    fullscreen,
    setFullscreen,
  }
}

export const nextPaint = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))

export function drawStill<L extends DrawnImage>(
  draw: (canvas: HTMLCanvasElement) => L | null,
): StillImage<L> {
  const canvas = document.createElement('canvas')
  const layout = draw(canvas)
  if (!layout) throw new Error("Couldn't draw the image")
  return { canvas, layout }
}

function overlay(
  canvas: HTMLCanvasElement,
  layout: DrawnImage,
  stickers: readonly Sticker[],
  images: ReadonlyMap<string, HTMLImageElement>,
): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(layout.scale, 0, 0, layout.scale, 0, 0)
  drawStickers(ctx, layout.width, layout.height, stickers, images)
}

interface ImageEditorProps<L extends DrawnImage> {
  editor: ImageEditorState
  draw: (canvas: HTMLCanvasElement, scale: number) => L | null
  fontsLoaded: number
  animate?: Animate<L>
  renderStill: (scale: number, signal?: AbortSignal) => Promise<StillImage<L>>
  filename: string
  subject: string
  settingsLabel: string
  settings: (layout: L | null) => ReactNode
  placeholder?: string | null
  onTap?: (layout: L, point: ImagePoint) => void
  beneathStickers?: (layout: L) => ReactNode
  aboveStickers?: (layout: L) => ReactNode
  controls?: ReactNode
}

export function ImageEditor<L extends DrawnImage>({
  editor,
  draw,
  fontsLoaded,
  animate,
  renderStill,
  filename,
  subject,
  settingsLabel,
  settings,
  placeholder = null,
  onTap,
  beneathStickers,
  aboveStickers,
  controls,
}: ImageEditorProps<L>) {
  const { previewScale, size, setSize, onDetail, fullscreen, setFullscreen } =
    editor
  const viewResets = useSettings((s) => s.viewResets)
  const quality = useImageOptions((s) => s.quality)
  const format = useImageOptions((s) => s.format)
  const compact = useCompactLayout()
  const stickers = useStickers((s) => s.stickers)
  const stickerImages = useStickerImages(stickers)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const imageHidden = compact && settingsOpen
  const settingsId = useId()
  const [exportOpen, setExportOpen] = useState(false)
  const [insertOpen, setInsertOpen] = useState(false)
  const [layout, setLayout] = useState<L | null>(null)
  const lastDraw = useRef({ end: 0, took: 0 })
  const animated = animate !== undefined
  const empty = placeholder !== null

  // biome-ignore lint/correctness/useExhaustiveDependencies: the canvas remounts when it moves in or out of full screen
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || fontsLoaded === 0 || empty) return
    let timer = 0
    let request = 0

    const paint = () => {
      const start = performance.now()
      const target = animate ? document.createElement('canvas') : canvas
      const drawn = draw(target, previewScale)
      const end = performance.now()
      lastDraw.current = { end, took: end - start }
      if (drawn) {
        const { width, height } = drawn
        setSize((prev) =>
          prev.width === width && prev.height === height
            ? prev
            : { width, height },
        )
      }
      setLayout(drawn)
      if (!animate || !drawn || imageHidden) return

      let shown = -1
      const tick = (now: number) => {
        const frame = Math.floor(now / FRAME_MS) % GIF_FRAMES
        if (frame !== shown) {
          shown = frame
          animate(canvas, target, drawn, frame / GIF_FRAMES)
        }
        request = requestAnimationFrame(tick)
      }
      request = requestAnimationFrame(tick)
    }

    const wait =
      lastDraw.current.end + lastDraw.current.took - performance.now()
    if (wait > 0) timer = window.setTimeout(paint, wait)
    else paint()
    return () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(request)
    }
  }, [
    draw,
    animate,
    fontsLoaded,
    empty,
    fullscreen,
    imageHidden,
    previewScale,
    setSize,
  ])

  const closeFullscreen = useCallback(
    () => setFullscreen(false),
    [setFullscreen],
  )
  const openFullscreen = () => {
    setFullscreen(true)
    document.documentElement.requestFullscreen?.().catch(() => {})
  }

  const renderExport: RenderExport = async (onProgress, signal) => {
    const still = await renderStill(QUALITY_SCALES[quality], signal)
    if (animate) {
      return renderGif(
        (target, phase) => {
          animate(target, still.canvas, still.layout, phase)
          overlay(target, still.layout, stickers, stickerImages)
        },
        onProgress,
        signal,
      )
    }
    overlay(still.canvas, still.layout, stickers, stickerImages)
    onProgress(0.5)
    await nextPaint()
    signal.throwIfAborted()
    const blob = await canvasToBlob(still.canvas, format)
    onProgress(1)
    return blob
  }

  async function copy() {
    // made right away so the click still counts as a user gesture
    const png = renderStill(SCALE).then(({ canvas, layout }) => {
      overlay(canvas, layout, stickers, stickerImages)
      return canvasToBlob(canvas)
    })
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
      toast.success('Image copied')
    } catch {
      toast.error("Couldn't copy the image")
    }
  }

  const viewer = empty ? (
    <p className='grid h-full place-items-center p-6 text-center text-sm text-muted-foreground'>
      {placeholder}
    </p>
  ) : (
    <PanZoom
      contentWidth={size.width * SCALE}
      contentHeight={size.height * SCALE}
      resetKey={viewResets}
      onDetail={onDetail}
      onTap={(point) => {
        if (layout) onTap?.(layout, point)
      }}
      overlay={
        <>
          {layout && beneathStickers?.(layout)}
          <StickerLayer
            imageWidth={size.width}
            imageHeight={size.height}
            images={stickerImages}
          />
          {layout && aboveStickers?.(layout)}
        </>
      }
      controls={controls}
    >
      <canvas ref={canvasRef} className='block size-full' />
    </PanZoom>
  )

  return (
    <div className='@container flex h-full flex-col'>
      <div className='flex flex-wrap items-center justify-end gap-2 border-b p-3'>
        <Button
          variant='outline'
          size='sm'
          disabled={empty}
          onClick={() => setInsertOpen(true)}
        >
          <ImagePlus />
          Insert image
        </Button>
        <Button
          variant='outline'
          size='sm'
          disabled={empty}
          onClick={openFullscreen}
        >
          <Maximize />
          Full screen
        </Button>
        <Button
          variant='outline'
          size='sm'
          onClick={copy}
          disabled={empty || animated}
        >
          <Copy />
          Copy
        </Button>
        <Button size='sm' disabled={empty} onClick={() => setExportOpen(true)}>
          <Download />
          Download
        </Button>
      </div>
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col',
          !compact && '@3xl:flex-row',
        )}
      >
        <div
          className={cn(
            'min-h-0 min-w-0 flex-1 bg-muted/40',
            imageHidden && 'hidden',
          )}
        >
          {fullscreen ? (
            <p className='grid h-full place-items-center text-sm text-muted-foreground'>
              Showing in full screen
            </p>
          ) : (
            viewer
          )}
        </div>
        {compact && (
          <button
            type='button'
            aria-expanded={settingsOpen}
            aria-controls={settingsId}
            onClick={() => setSettingsOpen((open) => !open)}
            className={cn(
              'flex h-11 shrink-0 items-center justify-center gap-2 text-sm font-semibold hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:ring-inset',
              settingsOpen ? 'border-b' : 'border-t',
            )}
          >
            {settingsLabel}
            {settingsOpen ? (
              <ChevronDown className='size-4' />
            ) : (
              <ChevronUp className='size-4' />
            )}
          </button>
        )}
        {(!compact || settingsOpen) && (
          <aside
            id={settingsId}
            aria-label={settingsLabel}
            className={cn(
              'overflow-y-auto',
              compact
                ? 'min-h-0 flex-1'
                : 'max-h-[45%] shrink-0 border-t @3xl:max-h-none @3xl:w-72 @3xl:border-t-0 @3xl:border-l',
            )}
          >
            {settings(layout)}
          </aside>
        )}
      </div>
      {fullscreen && (
        <FullscreenView onClose={closeFullscreen}>{viewer}</FullscreenView>
      )}
      <InsertImageDialog
        open={insertOpen}
        onOpenChange={setInsertOpen}
        imageWidth={size.width}
        imageHeight={size.height}
        subject={subject}
      />
      <ExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        imageWidth={size.width}
        imageHeight={size.height}
        ready={fontsLoaded > 0 && size.width > 0}
        animated={animated}
        filename={filename}
        render={renderExport}
      />
    </div>
  )
}
