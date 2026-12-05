import { ArrowLeft } from 'lucide-react'
import { useRef, useState } from 'react'
import { ImageCropper } from '@/components/image-cropper'
import { ImageDropzone } from '@/components/image-dropzone'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  BACKGROUND_PRESETS,
  backgroundBlur,
  cropArea,
  defaultCrop,
  type ImageSize,
  loadBackgroundImage,
  presetThumbnail,
  sameSource,
  toCropRect,
} from '@/lib/backgrounds'
import { deleteUpload, flattenImage, saveUpload } from '@/lib/uploads'
import {
  type BackgroundSource,
  type CropRect,
  useImageOptions,
} from '@/stores/image-options'

const MAX_SIDE = 4096

export type BackgroundDialogStart = 'pick' | 'crop'

type Step =
  | { kind: 'pick' }
  | {
      kind: 'crop'
      source: BackgroundSource
      image: HTMLImageElement
      crop: CropRect
      fresh: boolean
    }

interface BackgroundImageDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  start: BackgroundDialogStart
  currentImage: HTMLImageElement | null
  imageSize: ImageSize | null
}

export function BackgroundImageDialog({
  open,
  onOpenChange,
  start,
  currentImage,
  imageSize,
}: BackgroundImageDialogProps) {
  const background = useImageOptions((s) => s.background)
  const setBackground = useImageOptions((s) => s.setBackground)
  const count = useImageOptions((s) => s.count)
  const aspect = imageSize ? imageSize.width / imageSize.height : 16 / 9

  const cropStep = (
    source: BackgroundSource,
    image: HTMLImageElement,
    fresh: boolean,
  ): Step => {
    const iw = image.naturalWidth
    const ih = image.naturalHeight
    const keep = sameSource(background.image, source) && background.crop
    return {
      kind: 'crop',
      source,
      image,
      fresh,
      crop: keep
        ? toCropRect(cropArea(background.crop, iw, ih, aspect), iw, ih)
        : defaultCrop(iw, ih, aspect),
    }
  }

  const [step, setStep] = useState<Step>(() =>
    start === 'crop' && background.image && currentImage
      ? cropStep(background.image, currentImage, false)
      : { kind: 'pick' },
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const used = useRef(false)

  const discard = (current: Step) => {
    if (
      current.kind === 'crop' &&
      current.fresh &&
      current.source.type === 'upload'
    ) {
      deleteUpload(current.source.key)
    }
  }

  const pickPreset = async (id: string) => {
    const source: BackgroundSource = { type: 'preset', id }
    setBusy(true)
    setError(null)
    const image = await loadBackgroundImage(source)
    setBusy(false)
    if (image) setStep(cropStep(source, image, false))
    else setError("Couldn't load that background")
  }

  const upload = async (file: File) => {
    setBusy(true)
    setError(null)
    try {
      const { blob } = await flattenImage(file, MAX_SIDE)
      const source: BackgroundSource = {
        type: 'upload',
        key: await saveUpload(blob),
      }
      const image = await loadBackgroundImage(source)
      if (!image) throw new Error("Couldn't use that image")
      setStep(cropStep(source, image, true))
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Couldn't use that image",
      )
    } finally {
      setBusy(false)
    }
  }

  const use = () => {
    if (step.kind !== 'crop') return
    const previous = background.image
    setBackground({ kind: 'image', image: step.source, crop: step.crop })
    if (previous?.type === 'upload' && !sameSource(previous, step.source)) {
      deleteUpload(previous.key)
    }
    used.current = true
    onOpenChange(false)
  }

  const back = () => {
    discard(step)
    setError(null)
    setStep({ kind: 'pick' })
  }

  const blurred =
    step.kind === 'crop' &&
    imageSize !== null &&
    backgroundBlur(step.crop.w * step.image.naturalWidth, imageSize.width) > 0

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !used.current) discard(step)
        setError(null)
        onOpenChange(next)
      }}
    >
      <DialogContent className='sm:max-w-2xl'>
        {step.kind === 'pick' ? (
          <>
            <DialogHeader>
              <DialogTitle>Background image</DialogTitle>
              <DialogDescription>
                Choose a preset or upload your own, then crop it.
              </DialogDescription>
            </DialogHeader>
            <Tabs defaultValue='presets'>
              <TabsList>
                <TabsTrigger value='presets'>Presets</TabsTrigger>
                <TabsTrigger value='upload'>Upload</TabsTrigger>
              </TabsList>
              <TabsContent value='presets'>
                <div className='grid max-h-[50svh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4'>
                  {BACKGROUND_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type='button'
                      aria-label={preset.name}
                      disabled={busy}
                      onClick={() => pickPreset(preset.id)}
                      className='rounded-md p-1 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-60'
                    >
                      <img
                        src={presetThumbnail(preset.id)}
                        alt=''
                        loading='lazy'
                        draggable={false}
                        className='aspect-[3/4] w-full rounded-sm object-cover'
                      />
                    </button>
                  ))}
                </div>
              </TabsContent>
              <TabsContent value='upload'>
                <ImageDropzone
                  onFile={upload}
                  busy={busy}
                  listenForPaste={open}
                  className='h-[min(18rem,50svh)]'
                />
              </TabsContent>
            </Tabs>
          </>
        ) : (
          <>
            <DialogHeader>
              <div className='flex items-center gap-2'>
                <Button
                  variant='ghost'
                  size='icon-sm'
                  aria-label='Back'
                  onClick={back}
                >
                  <ArrowLeft />
                </Button>
                <DialogTitle>Crop background</DialogTitle>
              </div>
              <DialogDescription>
                {imageSize
                  ? `Crop to fit your b${count}'s size (${Math.round(imageSize.width).toLocaleString()} × ${Math.round(imageSize.height).toLocaleString()}).`
                  : `Crop to fit your b${count}'s size.`}
              </DialogDescription>
            </DialogHeader>
            <ImageCropper
              image={step.image}
              aspect={aspect}
              crop={step.crop}
              onChange={(crop) => setStep({ ...step, crop })}
            />
            {blurred && (
              <p className='text-sm text-muted-foreground'>
                The crop is smaller than your b{count} so it will be blurred to
                hide upscaling.
              </p>
            )}
            <DialogFooter>
              <Button onClick={use}>Use</Button>
            </DialogFooter>
          </>
        )}
        {error && <p className='text-sm text-destructive'>{error}</p>}
      </DialogContent>
    </Dialog>
  )
}
