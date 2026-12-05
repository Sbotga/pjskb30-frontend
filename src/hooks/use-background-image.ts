import { useEffect, useState } from 'react'
import { loadBackgroundImage, sameSource } from '@/lib/backgrounds'
import type { BackgroundSource } from '@/stores/image-options'

export function useBackgroundImage(
  source: BackgroundSource | null,
): HTMLImageElement | null {
  const [loaded, setLoaded] = useState<{
    source: BackgroundSource
    image: HTMLImageElement | null
  } | null>(null)

  useEffect(() => {
    if (!source) return
    let active = true
    loadBackgroundImage(source).then((image) => {
      if (active) setLoaded({ source, image })
    })
    return () => {
      active = false
    }
  }, [source])

  return source && loaded && sameSource(loaded.source, source)
    ? loaded.image
    : null
}
