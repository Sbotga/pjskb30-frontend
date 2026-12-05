import { createContext, useContext } from 'react'
import { create, type StoreApi, type UseBoundStore } from 'zustand'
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

export interface StickersState {
  stickers: Sticker[]
  selected: string | null
  region: Region
  add: (sticker: Omit<Sticker, 'id'>) => void
  change: (id: string, patch: Partial<Omit<Sticker, 'id' | 'source'>>) => void
  remove: (id: string) => void
  select: (id: string | null) => void
  setRegion: (region: Region) => void
}

export type StickerStore = UseBoundStore<StoreApi<StickersState>>

export const sourceKey = (source: StickerSource): string =>
  source.kind === 'url' ? source.url : `upload:${source.key}`

const createStickerStore = (name: string): StickerStore =>
  create<StickersState>()(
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
        name,
        partialize: ({ stickers, region }) => ({ stickers, region }),
      },
    ),
  )

export const b30Stickers = createStickerStore('pjskb30:stickers')
export const profileStickers = createStickerStore('pjskb30:profile-stickers')

const StickerStoreContext = createContext<StickerStore>(b30Stickers)
export const StickerStoreProvider = StickerStoreContext.Provider

export function useStickers<T>(selector: (state: StickersState) => T): T {
  return useContext(StickerStoreContext)(selector)
}
