import { create } from 'zustand'

interface FocusState {
  card: string | null
  highlight: string | null
  pending: string | null
  selectCard: (id: string | null) => void
  jumpTo: (id: string) => void
  jumped: () => void
  clearHighlight: () => void
}

export const useFocus = create<FocusState>()((set) => ({
  card: null,
  highlight: null,
  pending: null,
  selectCard: (card) => set({ card }),
  jumpTo: (id) => set({ highlight: id, pending: id }),
  jumped: () => set({ pending: null }),
  clearHighlight: () => set({ highlight: null }),
}))
