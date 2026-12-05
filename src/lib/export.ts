import type { ExportFormat, ExportQuality } from '@/stores/image-options'
import type { GifWorkerMessage, GifWorkerReply } from '@/workers/gif.worker'

export const LOOP_MS = 2400
export const GIF_FRAMES = 48
export const FRAME_MS = LOOP_MS / GIF_FRAMES
export const QUALITY_SCALES: Record<ExportQuality, number> = {
  low: 1,
  medium: 1.5,
  high: 2,
}

const MIME: Record<ExportFormat, string> = {
  png: 'image/png',
  webp: 'image/webp',
  jpg: 'image/jpeg',
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: ExportFormat = 'png',
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Export failed'))
        else if (blob.type !== MIME[format]) {
          reject(
            new Error(`Your browser can't save ${format.toUpperCase()} images`),
          )
        } else resolve(blob)
      },
      MIME[format],
      format === 'png' ? undefined : 0.95,
    )
  })
}

const IN_FLIGHT = 2

interface Pending {
  resolve: (reply: GifWorkerReply) => void
  reject: (error: Error) => void
}

export async function renderGif(
  render: (canvas: HTMLCanvasElement, phase: number) => void,
  onProgress: (done: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Export failed')

  const worker = new Worker(
    new URL('../workers/gif.worker.ts', import.meta.url),
    { type: 'module' },
  )
  const pending: Pending[] = []
  const failAll = (error: Error) => {
    for (const p of pending.splice(0)) p.reject(error)
  }
  worker.onmessage = ({ data }: MessageEvent<GifWorkerReply>) =>
    pending.shift()?.resolve(data)
  worker.onerror = (event) =>
    failAll(new Error(event.message || 'Export failed'))
  const onAbort = () => failAll(new DOMException('Cancelled', 'AbortError'))
  signal.addEventListener('abort', onAbort)
  const send = (message: GifWorkerMessage, transfer: Transferable[] = []) =>
    new Promise<GifWorkerReply>((resolve, reject) => {
      pending.push({ resolve, reject })
      worker.postMessage(message, transfer)
    })

  try {
    const acks: Promise<GifWorkerReply>[] = []
    let encoded = 0
    const settleOldest = async () => {
      await acks.shift()
      encoded++
      onProgress(encoded / (GIF_FRAMES + 1))
    }
    for (let frame = 0; frame < GIF_FRAMES; frame++) {
      signal.throwIfAborted()
      render(canvas, frame / GIF_FRAMES)
      const { data, width, height } = ctx.getImageData(
        0,
        0,
        canvas.width,
        canvas.height,
      )
      acks.push(
        send(
          { type: 'frame', width, height, delay: FRAME_MS, rgba: data.buffer },
          [data.buffer],
        ),
      )
      if (acks.length >= IN_FLIGHT) await settleOldest()
    }
    while (acks.length) await settleOldest()
    const reply = await send({ type: 'finish' })
    if (reply.type !== 'done') throw new Error('Export failed')
    onProgress(1)
    return new Blob([reply.bytes], { type: 'image/gif' })
  } finally {
    signal.removeEventListener('abort', onAbort)
    worker.terminate()
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
