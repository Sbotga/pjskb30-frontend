import { loadUploadImage } from '@/lib/uploads'
import type { BackgroundSource, CropRect } from '@/stores/image-options'

export interface BackgroundPreset {
  id: string
  name: string
}

export const BACKGROUND_PRESETS: readonly BackgroundPreset[] = [
  { id: 'ichika-47', name: 'Ichika' },
  { id: 'saki-14', name: 'Saki' },
  { id: 'miku-67', name: 'Miku' },
  { id: 'rin-36', name: 'Rin' },
  { id: 'len-40', name: 'Len' },
  { id: 'luka-11', name: 'Luka' },
  { id: 'meiko-43', name: 'MEIKO' },
  { id: 'kaito-55', name: 'KAITO' },
]

export const presetUrl = (id: string): string => `/backgrounds/${id}.webp`
export const presetThumbnail = (id: string): string =>
  `/backgrounds/thumbs/${id}.webp`

export const sameSource = (
  a: BackgroundSource | null,
  b: BackgroundSource | null,
): boolean =>
  a !== null &&
  b !== null &&
  (a.type === 'upload'
    ? b.type === 'upload' && a.key === b.key
    : b.type === 'preset' && a.id === b.id)

const presets = new Map<string, Promise<HTMLImageElement | null>>()

function loadPresetImage(id: string): Promise<HTMLImageElement | null> {
  let promise = presets.get(id)
  if (!promise) {
    promise = new Promise((resolve) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => {
        presets.delete(id)
        resolve(null)
      }
      img.src = presetUrl(id)
    })
    presets.set(id, promise)
  }
  return promise
}

export function loadBackgroundImage(
  source: BackgroundSource,
): Promise<HTMLImageElement | null> {
  if (source.type === 'upload') return loadUploadImage(source.key)
  if (source.type === 'preset') return loadPresetImage(source.id)
  return Promise.resolve(null)
}

export interface ImageSize {
  width: number
  height: number
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

const FOCUS_Y = 0.3

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max)

export function largestCrop(
  imageWidth: number,
  imageHeight: number,
  aspect: number,
): { w: number; h: number } {
  const w = Math.min(imageWidth, imageHeight * aspect)
  return { w, h: w / aspect }
}

export function defaultCrop(
  imageWidth: number,
  imageHeight: number,
  aspect: number,
): CropRect {
  const { w, h } = largestCrop(imageWidth, imageHeight, aspect)
  return {
    x: (imageWidth - w) / 2 / imageWidth,
    y: ((imageHeight - h) * FOCUS_Y) / imageHeight,
    w: w / imageWidth,
    h: h / imageHeight,
  }
}

export function cropArea(
  crop: CropRect | null,
  imageWidth: number,
  imageHeight: number,
  aspect: number,
): Rect {
  const saved = crop ?? defaultCrop(imageWidth, imageHeight, aspect)
  const cx = (saved.x + saved.w / 2) * imageWidth
  const cy = (saved.y + saved.h / 2) * imageHeight
  const area = saved.w * imageWidth * saved.h * imageHeight
  const largest = largestCrop(imageWidth, imageHeight, aspect)
  const w = Math.min(largest.w, Math.sqrt(area * aspect))
  const h = w / aspect
  return {
    x: clamp(cx - w / 2, 0, imageWidth - w),
    y: clamp(cy - h / 2, 0, imageHeight - h),
    w,
    h,
  }
}

export function toCropRect(
  area: Rect,
  imageWidth: number,
  imageHeight: number,
): CropRect {
  return {
    x: area.x / imageWidth,
    y: area.y / imageHeight,
    w: area.w / imageWidth,
    h: area.h / imageHeight,
  }
}

const BLUR_FROM = 1.25
const BLUR_PER_STEP = 1.2
const BLUR_MAX = 14

export function backgroundBlur(
  sourceWidth: number,
  imageWidth: number,
): number {
  const upscale = imageWidth / Math.max(sourceWidth, 1)
  return upscale <= BLUR_FROM
    ? 0
    : Math.min(BLUR_MAX, (upscale - 1) * BLUR_PER_STEP)
}
