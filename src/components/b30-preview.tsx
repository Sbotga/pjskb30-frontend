import {
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ImagePlus,
  Maximize,
} from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useShallow } from 'zustand/react/shallow'
import { CardHits, CardSelection, hitCard } from '@/components/card-layer'
import { ExportDialog, type RenderExport } from '@/components/export-dialog'
import { FullscreenView } from '@/components/fullscreen-view'
import { ImageOptionsPanel } from '@/components/image-options-panel'
import { InsertImageDialog } from '@/components/insert-image-dialog'
import { PanZoom } from '@/components/pan-zoom'
import { StickerLayer } from '@/components/sticker-layer'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  canvasFontRequests,
  type DrawOptions,
  drawB30,
  type ImageLayout,
  jacketPixels,
  type ProfileDrawing,
  SCALE,
} from '@/draw/b30'
import { drawFrame } from '@/draw/effects'
import { drawStickers } from '@/draw/stickers'
import { useBackgroundImage } from '@/hooks/use-background-image'
import { useCanvasFonts } from '@/hooks/use-canvas-fonts'
import { useCompactLayout } from '@/hooks/use-compact-layout'
import { useJacketImages } from '@/hooks/use-jacket-images'
import { useProfileImage } from '@/hooks/use-profile-image'
import { useStickerImages } from '@/hooks/use-sticker-images'
import type { B30 } from '@/lib/b30'
import {
  canvasToBlob,
  FRAME_MS,
  GIF_FRAMES,
  QUALITY_SCALES,
  renderGif,
} from '@/lib/export'
import { jacketSize, loadJackets } from '@/lib/jackets'
import { cn } from '@/lib/utils'
import { useFocus } from '@/stores/focus'
import { useImageOptions } from '@/stores/image-options'
import { useSettings } from '@/stores/settings'
import { type Sticker, useStickers } from '@/stores/stickers'

interface CanvasSize {
  width: number
  height: number
}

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

export function B30Preview({ b30 }: { b30: B30 }) {
  const options = useImageOptions(
    useShallow(
      ({
        update,
        setShown,
        setEffect,
        setGrid,
        setBackground,
        setProfile,
        reset,
        ...options
      }) => options,
    ),
  )
  const titleLanguage = useSettings((s) => s.titleLanguage)
  const viewResets = useSettings((s) => s.viewResets)
  const view = useSettings((s) => s.view)
  const updateSettings = useSettings((s) => s.update)
  const selectSongs = useSettings((s) => s.selectSongs)
  const compact = useCompactLayout()
  const selectCard = useFocus((s) => s.selectCard)
  const jumpTo = useFocus((s) => s.jumpTo)
  const [size, setSize] = useState<CanvasSize>({ width: 0, height: 0 })
  const [detail, setDetail] = useState(0)
  const previewScale = previewScaleFor(detail, size)
  const images = useJacketImages(
    b30,
    jacketSize(jacketPixels(options.cardStyle) * previewScale),
  )
  const stickers = useStickers((s) => s.stickers)
  const stickerImages = useStickerImages(stickers)
  const backgroundImage = useBackgroundImage(options.background.image)
  const profileImage = useProfileImage(options.profile)
  const { side, comment } = options.profile
  const profile = useMemo<ProfileDrawing | null>(
    () =>
      profileImage && side !== 'none'
        ? { image: profileImage, side, comment }
        : null,
    [profileImage, side, comment],
  )
  const fontRequests = useMemo(
    () =>
      canvasFontRequests(
        b30,
        options.gameTitle,
        options.dateFormat,
        titleLanguage,
        profile?.comment ?? '',
      ),
    [b30, options.gameTitle, options.dateFormat, titleLanguage, profile],
  )
  const fontLoads = useCanvasFonts(fontRequests)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const imageHidden = compact && settingsOpen
  const settingsId = useId()
  const [exportOpen, setExportOpen] = useState(false)
  const [insertOpen, setInsertOpen] = useState(false)
  const [layout, setLayout] = useState<ImageLayout | null>(null)
  const detailTimer = useRef(0)
  const lastDraw = useRef({ end: 0, took: 0 })

  const onDetail = useCallback((detail: number) => {
    window.clearTimeout(detailTimer.current)
    detailTimer.current = window.setTimeout(
      () => setDetail(detail),
      DETAIL_SETTLE_MS,
    )
  }, [])
  useEffect(() => () => window.clearTimeout(detailTimer.current), [])

  // biome-ignore lint/correctness/useExhaustiveDependencies: the canvas remounts when it moves in or out of full screen
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || fontLoads === 0) return
    let timer = 0
    let request = 0

    const draw = () => {
      const start = performance.now()
      const target = options.animated
        ? document.createElement('canvas')
        : canvas
      const layout = drawB30(
        target,
        { b30, images, backgroundImage, profile, options, titleLanguage },
        previewScale,
      )
      const end = performance.now()
      lastDraw.current = { end, took: end - start }
      if (layout) {
        const { width, height } = layout
        setSize((prev) =>
          prev.width === width && prev.height === height
            ? prev
            : { width, height },
        )
      }
      setLayout(layout)
      if (!options.animated || !layout || imageHidden) return

      let shown = -1
      const tick = (now: number) => {
        const frame = Math.floor(now / FRAME_MS) % GIF_FRAMES
        if (frame !== shown) {
          shown = frame
          drawFrame(canvas, target, layout, options.effects, frame / GIF_FRAMES)
        }
        request = requestAnimationFrame(tick)
      }
      request = requestAnimationFrame(tick)
    }

    const wait =
      lastDraw.current.end + lastDraw.current.took - performance.now()
    if (wait > 0) timer = window.setTimeout(draw, wait)
    else draw()
    return () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(request)
    }
  }, [
    b30,
    images,
    backgroundImage,
    profile,
    options,
    titleLanguage,
    fontLoads,
    fullscreen,
    imageHidden,
    previewScale,
  ])

  const closeFullscreen = useCallback(() => setFullscreen(false), [])
  const jump = (id: string) => {
    if (compact) updateSettings({ mobileView: 'list' })
    else if (view === 'image') updateSettings({ view: 'both' })
    if (fullscreen) {
      if (document.fullscreenElement) void document.exitFullscreen()
      setFullscreen(false)
    }
    jumpTo(id)
  }
  const openFullscreen = () => {
    setFullscreen(true)
    document.documentElement.requestFullscreen?.().catch(() => {})
  }

  const drawOptions: DrawOptions = {
    b30,
    images,
    backgroundImage,
    profile,
    options,
    titleLanguage,
  }

  const exportJackets = async (scale: number) =>
    new Map<string, CanvasImageSource>([
      ...images,
      ...(await loadJackets(
        b30,
        jacketSize(jacketPixels(options.cardStyle) * scale),
        false,
      )),
    ])

  const renderExport: RenderExport = async (onProgress, signal) => {
    const scale = QUALITY_SCALES[options.quality]
    const jackets = await exportJackets(scale)
    signal.throwIfAborted()
    await nextPaint()
    const still = drawStill({ ...drawOptions, images: jackets }, scale)
    if (options.animated) {
      return renderGif(
        (target, phase) => {
          drawFrame(target, still.canvas, still.layout, options.effects, phase)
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
    const blob = await canvasToBlob(still.canvas, options.format)
    onProgress(1)
    return blob
  }

  async function copy() {
    // made right away so the click still counts as a user gesture
    const png = exportJackets(SCALE).then((jackets) => {
      const { canvas, layout } = drawStill(
        { ...drawOptions, images: jackets },
        SCALE,
      )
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

  const viewer = (
    <PanZoom
      contentWidth={size.width * SCALE}
      contentHeight={size.height * SCALE}
      resetKey={viewResets}
      onDetail={onDetail}
      onTap={(point) => {
        if (layout && selectSongs)
          selectCard(hitCard(layout, point.x, point.y)?.entry.chart.id ?? null)
      }}
      overlay={
        <>
          {layout && selectSongs && (
            <CardHits layout={layout} titleLanguage={titleLanguage} />
          )}
          <StickerLayer
            imageWidth={size.width}
            imageHeight={size.height}
            images={stickerImages}
          />
          {layout && selectSongs && (
            <CardSelection layout={layout} onJump={jump} />
          )}
        </>
      }
      controls={
        <SelectSongsToggle
          checked={selectSongs}
          onChange={(next) => {
            updateSettings({ selectSongs: next })
            if (!next) selectCard(null)
          }}
        />
      }
    >
      <canvas ref={canvasRef} className='block size-full' />
    </PanZoom>
  )

  return (
    <div className='@container flex h-full flex-col'>
      <div className='flex flex-wrap items-center justify-end gap-2 border-b p-3'>
        <Button variant='outline' size='sm' onClick={() => setInsertOpen(true)}>
          <ImagePlus />
          Insert image
        </Button>
        <Button variant='outline' size='sm' onClick={openFullscreen}>
          <Maximize />
          Full screen
        </Button>
        <Button
          variant='outline'
          size='sm'
          onClick={copy}
          disabled={options.animated}
        >
          <Copy />
          Copy
        </Button>
        <Button size='sm' onClick={() => setExportOpen(true)}>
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
            Image settings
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
            aria-label='Image settings'
            className={cn(
              'overflow-y-auto',
              compact
                ? 'min-h-0 flex-1'
                : 'max-h-[45%] shrink-0 border-t @3xl:max-h-none @3xl:w-72 @3xl:border-t-0 @3xl:border-l',
            )}
          >
            <ImageOptionsPanel
              imageSize={
                layout && { width: layout.width, height: layout.height }
              }
            />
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
        count={b30.size}
      />
      <ExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        imageWidth={size.width}
        imageHeight={size.height}
        ready={fontLoads > 0 && size.width > 0}
        filename={`pjsk-best-${b30.size}-${new Date().toISOString().slice(0, 10)}`}
        render={renderExport}
      />
    </div>
  )
}

function SelectSongsToggle({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  const id = useId()
  return (
    <label
      htmlFor={id}
      className='flex h-8 cursor-pointer items-center gap-2 px-2 text-sm'
    >
      <Switch id={id} size='sm' checked={checked} onCheckedChange={onChange} />
      Select songs
    </label>
  )
}

const nextPaint = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))

function drawStill(
  draw: DrawOptions,
  scale: number,
): { canvas: HTMLCanvasElement; layout: ImageLayout } {
  const canvas = document.createElement('canvas')
  const layout = drawB30(canvas, draw, scale)
  if (!layout) throw new Error("Couldn't draw the image")
  return { canvas, layout }
}

function overlay(
  canvas: HTMLCanvasElement,
  layout: ImageLayout,
  stickers: readonly Sticker[],
  images: ReadonlyMap<string, HTMLImageElement>,
): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(layout.scale, 0, 0, layout.scale, 0, 0)
  drawStickers(ctx, layout.width, layout.height, stickers, images)
}
