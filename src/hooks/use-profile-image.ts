import { useEffect, useMemo, useState } from 'react'
import { useProfileCatalog } from '@/hooks/use-profile-catalog'
import { profileImageUrl } from '@/lib/api'
import { frameParts, profileLevel } from '@/lib/profile'
import type { ProfileOptions } from '@/stores/image-options'

const SETTLE_MS = 400

function loadImage(url: string): Promise<HTMLImageElement | null> {
  const image = new Image()
  image.crossOrigin = 'anonymous'
  image.src = url
  return image.decode().then(
    () => image,
    () => null,
  )
}

export function useProfileImage(
  profile: ProfileOptions,
  on = profile.side !== 'none',
): HTMLImageElement | null {
  const { data } = useProfileCatalog(profile.region, on)
  const card = data?.cards.find((c) => c.id === profile.card)
  const frame = data?.frames.find((f) => f.id === profile.frame) ?? null
  const url = useMemo(
    () =>
      on && card
        ? profileImageUrl({
            region: profile.region,
            card: card.id,
            trained: profile.trained && card.trainable,
            level: profileLevel(card, profile.level),
            masterRank: profile.masterRank,
            name: profile.name.trim(),
            honors: profile.honors,
            frame: frame?.id ?? null,
            frameParts: frame && frameParts(frame, profile.frameParts),
          })
        : null,
    [on, card, frame, profile],
  )
  const [settled, setSettled] = useState(url)
  const [loaded, setLoaded] = useState<HTMLImageElement | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => setSettled(url), SETTLE_MS)
    return () => clearTimeout(timer)
  }, [url])

  useEffect(() => {
    if (!settled) return
    let active = true
    loadImage(settled).then((image) => {
      if (active && image) setLoaded(image)
    })
    return () => {
      active = false
    }
  }, [settled])

  return url ? loaded : null
}
