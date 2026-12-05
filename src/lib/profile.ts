import type { ProfileCard, ProfileFrame } from '@/lib/api'

export const profileLevel = (card: ProfileCard, level: number): number =>
  Math.min(Math.max(level, 1), card.max_level)

export function frameParts(
  frame: ProfileFrame,
  saved: readonly number[] | null,
): number[] | null {
  if (!frame.parts) return null
  const { characters, default: fallback } = frame.parts
  return fallback.map((character, slot) => {
    const chosen = saved?.length === fallback.length ? saved[slot] : undefined
    return chosen !== undefined && characters.includes(chosen)
      ? chosen
      : character
  })
}
