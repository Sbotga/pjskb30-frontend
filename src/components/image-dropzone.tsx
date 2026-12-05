import { ImageUp } from 'lucide-react'
import { type DragEvent, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

interface ImageDropzoneProps {
  onFile: (file: File) => void
  busy?: boolean
  listenForPaste?: boolean
  className?: string
}

const firstImage = (files: Iterable<File>): File | undefined =>
  [...files].find((file) => file.type.startsWith('image/'))

export function ImageDropzone({
  onFile,
  busy = false,
  listenForPaste = false,
  className,
}: ImageDropzoneProps) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  useEffect(() => {
    if (!listenForPaste || busy) return
    const onPaste = (event: ClipboardEvent) => {
      const file = firstImage(event.clipboardData?.files ?? [])
      if (!file) return
      event.preventDefault()
      onFile(file)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [listenForPaste, busy, onFile])

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setOver(false)
    const file = firstImage(event.dataTransfer.files)
    if (file && !busy) onFile(file)
  }

  return (
    <button
      type='button'
      disabled={busy}
      onClick={() => input.current?.click()}
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={cn(
        'flex w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-center text-sm text-muted-foreground transition-colors hover:bg-muted/50 disabled:opacity-60',
        over && 'border-primary bg-primary/5 text-foreground',
        className,
      )}
    >
      <ImageUp className='size-6' />
      <span>
        {busy
          ? 'Adding...'
          : listenForPaste
            ? 'Drag & Drop, Paste, or Select a File'
            : 'Drag & Drop or Select a File'}
      </span>
      <input
        ref={input}
        type='file'
        accept='image/*'
        hidden
        onChange={(event) => {
          const file = firstImage(event.target.files ?? [])
          event.target.value = ''
          if (file) onFile(file)
        }}
      />
    </button>
  )
}
