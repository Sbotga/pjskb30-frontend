import { useCallback, useId, useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { CardHits, CardSelection, hitCard } from '@/components/card-layer'
import {
  type Animate,
  drawStill,
  ImageEditor,
  nextPaint,
  useImageEditor,
} from '@/components/image-editor'
import { ImageOptionsPanel } from '@/components/image-options-panel'
import { Switch } from '@/components/ui/switch'
import {
  canvasFontRequests,
  drawB30,
  type ImageLayout,
  jacketPixels,
  type ProfileDrawing,
} from '@/draw/b30'
import { drawFrame } from '@/draw/effects'
import { useBackgroundImage } from '@/hooks/use-background-image'
import { useCanvasFonts } from '@/hooks/use-canvas-fonts'
import { useCompactLayout } from '@/hooks/use-compact-layout'
import { useJacketImages } from '@/hooks/use-jacket-images'
import { useProfileImage } from '@/hooks/use-profile-image'
import type { B30 } from '@/lib/b30'
import { jacketSize, loadJackets } from '@/lib/jackets'
import { useFocus } from '@/stores/focus'
import { useImageOptions } from '@/stores/image-options'
import { useSettings } from '@/stores/settings'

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
  const view = useSettings((s) => s.view)
  const updateSettings = useSettings((s) => s.update)
  const selectSongs = useSettings((s) => s.selectSongs)
  const compact = useCompactLayout()
  const selectCard = useFocus((s) => s.selectCard)
  const jumpTo = useFocus((s) => s.jumpTo)
  const editor = useImageEditor()
  const images = useJacketImages(
    b30,
    jacketSize(jacketPixels(options.cardStyle) * editor.previewScale),
  )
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
  const fontsLoaded = useCanvasFonts(fontRequests)

  const draw = useCallback(
    (canvas: HTMLCanvasElement, scale: number) =>
      drawB30(
        canvas,
        { b30, images, backgroundImage, profile, options, titleLanguage },
        scale,
      ),
    [b30, images, backgroundImage, profile, options, titleLanguage],
  )
  const { animated, effects } = options
  const animate = useMemo<Animate<ImageLayout> | undefined>(
    () =>
      animated
        ? (target, still, layout, phase) =>
            drawFrame(target, still, layout, effects, phase)
        : undefined,
    [animated, effects],
  )

  const renderStill = async (scale: number, signal?: AbortSignal) => {
    const jackets = new Map<string, CanvasImageSource>([
      ...images,
      ...(await loadJackets(
        b30,
        jacketSize(jacketPixels(options.cardStyle) * scale),
        false,
      )),
    ])
    signal?.throwIfAborted()
    await nextPaint()
    return drawStill((canvas) =>
      drawB30(
        canvas,
        {
          b30,
          images: jackets,
          backgroundImage,
          profile,
          options,
          titleLanguage,
        },
        scale,
      ),
    )
  }

  const jump = (id: string) => {
    if (compact) updateSettings({ mobileView: 'list' })
    else if (view === 'image') updateSettings({ view: 'both' })
    if (editor.fullscreen) {
      if (document.fullscreenElement) void document.exitFullscreen()
      editor.setFullscreen(false)
    }
    jumpTo(id)
  }

  return (
    <ImageEditor
      editor={editor}
      draw={draw}
      fontsLoaded={fontsLoaded}
      animate={animate}
      renderStill={renderStill}
      filename={`pjsk-best-${b30.size}-${new Date().toISOString().slice(0, 10)}`}
      subject={`b${b30.size}`}
      settingsLabel='Image settings'
      settings={(layout) => (
        <ImageOptionsPanel
          imageSize={layout && { width: layout.width, height: layout.height }}
        />
      )}
      onTap={(layout, point) => {
        if (selectSongs)
          selectCard(hitCard(layout, point.x, point.y)?.entry.chart.id ?? null)
      }}
      beneathStickers={(layout) =>
        selectSongs && (
          <CardHits layout={layout} titleLanguage={titleLanguage} />
        )
      }
      aboveStickers={(layout) =>
        selectSongs && <CardSelection layout={layout} onJump={jump} />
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
    />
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
