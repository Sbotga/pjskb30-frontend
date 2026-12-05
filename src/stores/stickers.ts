import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Region } from '@/lib/api'
import { deleteUpload } from '@/lib/uploads'

export type StickerSource =
  | { kind: 'url'; url: string }
  | { kind: 'upload'; key: string }

export interface Sticker {
  id: string
  source: StickerSource
  x: number
  y: number
  width: number
  aspect: number
  rotation: number
}

interface StickersState {
  stickers: Sticker[]
  selected: string | null
  region: Region
  add: (sticker: Omit<Sticker, 'id'>) => void
  change: (id: string, patch: Partial<Omit<Sticker, 'id' | 'source'>>) => void
  remove: (id: string) => void
  select: (id: string | null) => void
  setRegion: (region: Region) => void
}

export const sourceKey = (source: StickerSource): string =>
  source.kind === 'url' ? source.url : `upload:${source.key}`

export const useStickers = create<StickersState>()(
  persist(
    (set) => ({
      stickers: [],
      selected: null,
      region: 'en',
      add: (sticker) => {
        const id = crypto.randomUUID()
        set((s) => ({
          stickers: [...s.stickers, { ...sticker, id }],
          selected: id,
        }))
      },
      change: (id, patch) =>
        set((s) => ({
          stickers: s.stickers.map((sticker) =>
            sticker.id === id ? { ...sticker, ...patch } : sticker,
          ),
        })),
      remove: (id) =>
        set((s) => {
          const gone = s.stickers.find((sticker) => sticker.id === id)
          if (gone?.source.kind === 'upload') deleteUpload(gone.source.key)
          return {
            stickers: s.stickers.filter((sticker) => sticker.id !== id),
            selected: s.selected === id ? null : s.selected,
          }
        }),
      select: (selected) => set({ selected }),
      setRegion: (region) => set({ region }),
    }),
    {
      name: 'pjskb30:stickers',
      partialize: ({ stickers, region }) => ({ stickers, region }),
    },
  ),
)
