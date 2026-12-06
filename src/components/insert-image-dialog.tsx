import { useState } from 'react'
import { CustomImagePicker } from '@/components/custom-image-picker'
import { DecalPicker } from '@/components/decal-picker'
import { HonorPicker } from '@/components/honor-picker'
import { ImageDropzone } from '@/components/image-dropzone'
import { INSERT_SERVERS } from '@/components/picker-toolbar'
import { StampPicker } from '@/components/stamp-picker'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { Decal, Stamp } from '@/lib/api'
import { loadJacketImage } from '@/lib/jackets'
import { flattenImage, saveUpload } from '@/lib/uploads'
import { type StickerSource, useStickers } from '@/stores/stickers'

const UPLOAD_MAX_SIDE = 2048
const DEFAULT_MAX_WIDTH = 0.4
const INSERT_MARGIN = 24
const INSERT_TABS: readonly { value: string; label: string }[] = [
  { value: 'stamps', label: 'Stamps' },
  { value: 'decals', label: 'Decals' },
  { value: 'honors', label: 'Honors' },
  { value: 'custom', label: 'Custom' },
  { value: 'upload', label: 'Upload' },
]

interface InsertImageDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  imageWidth: number
  imageHeight: number
  subject: string
}

export function InsertImageDialog({
  open,
  onOpenChange,
  imageWidth,
  imageHeight,
  subject,
}: InsertImageDialogProps) {
  const add = useStickers((s) => s.add)
  const region = useStickers((s) => s.region)
  const setRegion = useStickers((s) => s.setRegion)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const insert = (source: StickerSource, width: number, height: number) => {
    const fullWidth = Math.max(imageWidth, 1)
    const fullHeight = Math.max(imageHeight, 1)
    const share = Math.min(width / fullWidth, DEFAULT_MAX_WIDTH)
    const aspect = height / width
    add({
      source,
      x: (INSERT_MARGIN + (share * fullWidth) / 2) / fullWidth,
      y: (INSERT_MARGIN + (share * fullWidth * aspect) / 2) / fullHeight,
      width: share,
      aspect,
      rotation: 0,
    })
    onOpenChange(false)
  }

  const pickUrl = async (url: string, failure: string) => {
    setBusy(true)
    setError(null)
    const img = await loadJacketImage(url)
    setBusy(false)
    if (!img) {
      setError(failure)
      return
    }
    insert({ kind: 'url', url }, img.naturalWidth, img.naturalHeight)
  }

  const upload = async (file: File) => {
    setBusy(true)
    setError(null)
    try {
      const { blob, width, height } = await flattenImage(file, UPLOAD_MAX_SIDE)
      insert({ kind: 'upload', key: await saveUpload(blob) }, width, height)
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Couldn't add that image",
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setError(null)
        onOpenChange(next)
      }}
    >
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>Insert image</DialogTitle>
          <DialogDescription>
            Insert an image to your {subject}.
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue='stamps' className='min-w-0'>
          <TabsList className='w-full'>
            {INSERT_TABS.map(({ value, label }) => (
              <TabsTrigger
                key={value}
                value={value}
                className='min-w-0 px-1 text-xs sm:px-2 sm:text-sm'
              >
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value='stamps'>
            <StampPicker
              busy={busy}
              onPick={(stamp: Stamp) =>
                pickUrl(stamp.url, "Couldn't load that stamp")
              }
            />
          </TabsContent>
          <TabsContent value='decals'>
            <DecalPicker
              busy={busy}
              onPick={(decal: Decal) =>
                pickUrl(decal.url, "Couldn't load that decal")
              }
            />
          </TabsContent>
          <TabsContent value='honors'>
            <HonorPicker
              region={region}
              onRegionChange={setRegion}
              serverOptions={INSERT_SERVERS}
              busy={busy}
              onPick={({ url }) => pickUrl(url, "Couldn't load that honor")}
            />
          </TabsContent>
          <TabsContent value='custom'>
            <CustomImagePicker
              busy={busy}
              onPick={(image) =>
                pickUrl(image.url, `Couldn't load ${image.name}`)
              }
            />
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
        {error && <p className='text-sm text-destructive'>{error}</p>}
      </DialogContent>
    </Dialog>
  )
}
