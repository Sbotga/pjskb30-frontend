import { useEffect, useState } from 'react'
import type { B30 } from '@/lib/b30'
import { bestJackets, type JacketSize, loadJacket } from '@/lib/jackets'

export function useJacketImages(
  b30: B30,
  size: JacketSize,
): ReadonlyMap<string, ImageBitmap> {
  const [images, setImages] = useState<ReadonlyMap<string, ImageBitmap>>(
    () => new Map(),
  )

  useEffect(() => {
    let active = true
    let frame = 0
    const wanted = bestJackets(b30)
    const current = new Set(wanted.map(({ url }) => url))
    const loaded = new Map<string, ImageBitmap>()
    const flush = () => {
      frame = 0
      const batch = [...loaded]
      loaded.clear()
      setImages((prev) => {
        const next = new Map(
          [...prev, ...batch].filter(([url]) => current.has(url)),
        )
        return next.size === prev.size &&
          [...next].every(([url, bitmap]) => prev.get(url) === bitmap)
          ? prev
          : next
      })
    }
    for (const { songId, url } of wanted) {
      loadJacket(songId, size).then((bitmap) => {
        if (!active || !bitmap) return
        loaded.set(url, bitmap)
        frame ||= requestAnimationFrame(flush)
      })
    }
    return () => {
      active = false
      cancelAnimationFrame(frame)
    }
  }, [b30, size])

  return images
}
