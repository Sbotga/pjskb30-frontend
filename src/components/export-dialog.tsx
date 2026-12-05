import { Download } from 'lucide-react'
import { useRef, useState } from 'react'
import { type Choice, ChoiceGroup } from '@/components/choice-group'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { downloadBlob, QUALITY_SCALES } from '@/lib/export'
import {
  type ExportFormat,
  type ExportQuality,
  useImageOptions,
} from '@/stores/image-options'

const FORMATS: readonly Choice<ExportFormat>[] = [
  { value: 'png', label: 'PNG' },
  { value: 'webp', label: 'WebP' },
  { value: 'jpg', label: 'JPG' },
]
const GIF_ONLY: readonly Choice<'gif'>[] = [{ value: 'gif', label: 'GIF' }]
const QUALITIES: readonly Choice<ExportQuality>[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]

export type RenderExport = (
  onProgress: (done: number) => void,
  signal: AbortSignal,
) => Promise<Blob>

interface ExportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  imageWidth: number
  imageHeight: number
  ready: boolean
  filename: string
  render: RenderExport
}

export function ExportDialog({
  open,
  onOpenChange,
  imageWidth,
  imageHeight,
  ready,
  filename,
  render,
}: ExportDialogProps) {
  const format = useImageOptions((s) => s.format)
  const quality = useImageOptions((s) => s.quality)
  const animated = useImageOptions((s) => s.animated)
  const update = useImageOptions((s) => s.update)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const controller = useRef<AbortController | null>(null)
  const busy = progress !== null
  const extension = animated ? 'gif' : format
  const scale = QUALITY_SCALES[quality]
  const width = Math.round(imageWidth * scale)
  const height = Math.round(imageHeight * scale)

  const changeOpen = (next: boolean) => {
    if (!next) controller.current?.abort()
    setError(null)
    onOpenChange(next)
  }

  async function start() {
    const abort = new AbortController()
    controller.current = abort
    setError(null)
    setProgress(0)
    try {
      const blob = await render(setProgress, abort.signal)
      downloadBlob(blob, `${filename}.${extension}`)
      onOpenChange(false)
    } catch (caught) {
      if (!abort.signal.aborted) {
        setError(
          caught instanceof Error
            ? caught.message
            : "Couldn't export the image",
        )
      }
    } finally {
      controller.current = null
      setProgress(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>Download image</DialogTitle>
          <DialogDescription>
            {animated
              ? 'Animated images save as GIF.'
              : 'Choose a format and quality.'}
          </DialogDescription>
        </DialogHeader>
        <div className='grid gap-4'>
          {animated ? (
            <ChoiceGroup
              label='Format'
              disabled
              value='gif'
              choices={GIF_ONLY}
              onChange={() => {}}
            />
          ) : (
            <ChoiceGroup
              label='Format'
              disabled={busy}
              value={format}
              choices={FORMATS}
              onChange={(next) => update({ format: next })}
            />
          )}
          <ChoiceGroup
            label='Quality'
            description={`${width.toLocaleString()} × ${height.toLocaleString()} pixels`}
            disabled={busy}
            value={quality}
            choices={QUALITIES}
            onChange={(next) => update({ quality: next })}
          />
          {busy && (
            <div className='grid gap-1.5'>
              <Progress value={progress * 100} aria-label='Rendering' />
              <p className='text-xs text-muted-foreground tabular-nums'>
                Rendering... {Math.round(progress * 100)}%
              </p>
            </div>
          )}
          {error && <p className='text-sm text-destructive'>{error}</p>}
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={() => changeOpen(false)}>
            Cancel
          </Button>
          <Button onClick={start} disabled={busy || !ready}>
            <Download />
            {busy ? 'Rendering...' : `Download ${extension.toUpperCase()}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
