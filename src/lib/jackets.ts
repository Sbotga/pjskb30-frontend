import { jacketUrl } from '@/lib/api'
import type { B30 } from '@/lib/b30'

const FULL_CACHE = 'pjskb30-jackets'

async function openCache(name: string): Promise<Cache | null> {
  try {
    return await caches.open(name)
  } catch {
    return null
  }
}

async function fetchJacket(url: string): Promise<Blob> {
  const res = await fetch(url, { mode: 'cors' })
  if (!res.ok) throw new Error(`jacket ${res.status}`)
  return res.blob()
}

async function cachedBlob(
  cacheName: string,
  url: string,
  create: () => Promise<Blob>,
): Promise<Blob> {
  const cache = await openCache(cacheName)
  const hit = await cache?.match(url)
  if (hit) return hit.blob()
  const blob = await create()
  await cache?.put(
    url,
    new Response(blob, { headers: { 'Content-Type': blob.type } }),
  )
  return blob
}

const fullImages = new Map<string, Promise<HTMLImageElement | null>>()

export function loadJacketImage(url: string): Promise<HTMLImageElement | null> {
  let promise = fullImages.get(url)
  if (!promise) {
    promise = cachedBlob(FULL_CACHE, url, () => fetchJacket(url))
      .then(
        (blob) =>
          new Promise<HTMLImageElement | null>((resolve) => {
            const img = new Image()
            img.onload = () => resolve(img)
            img.onerror = () => resolve(null)
            img.src = URL.createObjectURL(blob)
          }),
      )
      .catch(() => {
        fullImages.delete(url)
        return null
      })
    fullImages.set(url, promise)
  }
  return promise
}

export const JACKET_SIZES = [128, 256, 512] as const
export type JacketSize = (typeof JACKET_SIZES)[number]

export const jacketSize = (pixels: number): JacketSize =>
  JACKET_SIZES.find((size) => size >= pixels) ?? 512

const KEPT_JACKETS = 160
const jackets = new Map<string, Promise<ImageBitmap | null>>()

async function decodeJacket(url: string): Promise<ImageBitmap | null> {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    return await createImageBitmap(await res.blob())
  } catch {
    return null
  }
}

export function loadJacket(
  songId: number,
  size: JacketSize,
  keep = true,
): Promise<ImageBitmap | null> {
  const url = jacketUrl(songId, size)
  let promise = jackets.get(url)
  if (!keep) return promise ?? decodeJacket(url)
  if (promise) {
    jackets.delete(url)
  } else {
    promise = decodeJacket(url).then((bitmap) => {
      if (!bitmap) jackets.delete(url)
      return bitmap
    })
  }
  jackets.set(url, promise)
  for (const old of jackets.keys()) {
    if (jackets.size <= KEPT_JACKETS) break
    jackets.delete(old)
  }
  return promise
}

export function bestJackets(b30: B30): { songId: number; url: string }[] {
  const jackets = new Map<string, number>()
  for (const { chart } of b30.entries) {
    if (chart.jacket_url) jackets.set(chart.jacket_url, chart.song_id)
  }
  return [...jackets].map(([url, songId]) => ({ songId, url }))
}

export async function loadJackets(
  b30: B30,
  size: JacketSize,
  keep: boolean,
): Promise<Map<string, ImageBitmap>> {
  const loaded = await Promise.all(
    bestJackets(b30).map(async ({ songId, url }) => {
      const bitmap = await loadJacket(songId, size, keep)
      return bitmap ? ([url, bitmap] as const) : null
    }),
  )
  return new Map(loaded.filter((entry) => entry !== null))
}
