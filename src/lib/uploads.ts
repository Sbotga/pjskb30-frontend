import { del, get, set } from 'idb-keyval'

export interface FlatImage {
  blob: Blob
  width: number
  height: number
}

const storeKey = (key: string): string => `upload:${key}`
const images = new Map<string, Promise<HTMLImageElement | null>>()

export async function flattenImage(
  file: Blob,
  maxSide: number,
): Promise<FlatImage> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("That file isn't an image this browser can read")
  })
  const k = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * k))
  const height = Math.max(1, Math.round(bitmap.height * k))
  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error("Couldn't read the image")
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.95 })
  return { blob, width, height }
}

export async function saveUpload(blob: Blob): Promise<string> {
  const key = crypto.randomUUID()
  await set(storeKey(key), blob)
  return key
}

export function deleteUpload(key: string): void {
  images.delete(key)
  del(storeKey(key)).catch(() => {})
}

export function loadUploadImage(key: string): Promise<HTMLImageElement | null> {
  let promise = images.get(key)
  if (!promise) {
    promise = get<Blob>(storeKey(key))
      .then((blob) =>
        blob
          ? new Promise<HTMLImageElement | null>((resolve) => {
              const img = new Image()
              img.onload = () => resolve(img)
              img.onerror = () => resolve(null)
              img.src = URL.createObjectURL(blob)
            })
          : null,
      )
      .catch(() => null)
    images.set(key, promise)
  }
  return promise
}
