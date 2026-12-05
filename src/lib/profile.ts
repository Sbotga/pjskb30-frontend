import type { ProfileCard } from '@/lib/api'

export const profileLevel = (card: ProfileCard, level: number): number =>
  Math.min(Math.max(level, 1), card.max_level)
