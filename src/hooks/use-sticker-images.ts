import { useEffect, useState } from 'react'
import { loadJacketImage } from '@/lib/jackets'
import { loadUploadImage } from '@/lib/uploads'
import { type Sticker, sourceKey } from '@/stores/stickers'

export function useStickerImages(
  stickers: readonly Sticker[],
): ReadonlyMap<string, HTMLImageElement> {
  const [images, setImages] = useState<ReadonlyMap<string, HTMLImageElement>>(
    () => new Map(),
  )

  useEffect(() => {
    let active = true
    for (const { source } of stickers) {
      const key = sourceKey(source)
      const load =
        source.kind === 'url'
          ? loadJacketImage(source.url)
          : loadUploadImage(source.key)
      load.then((img) => {
        if (!active || !img) return
        setImages((prev) =>
          prev.get(key) === img ? prev : new Map(prev).set(key, img),
        )
      })
    }
    return () => {
      active = false
    }
  }, [stickers])

  return images
}
