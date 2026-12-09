import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Clear = 'fc' | 'ap'

export const isClear = (value: string): value is Clear =>
  value === 'fc' || value === 'ap'

interface ClearsState {
  clears: Record<string, Clear>
  setClear: (id: string, clear: Clear | null) => void
  replace: (clears: Record<string, Clear>) => void
  reset: () => void
}

export const useClears = create<ClearsState>()(
  persist(
    (set) => ({
      clears: {},
      setClear: (id, clear) =>
        set(({ clears }) => ({
          clears: clear
            ? { ...clears, [id]: clear }
            : Object.fromEntries(
                Object.entries(clears).filter(([key]) => key !== id),
              ),
        })),
      replace: (clears) => set({ clears }),
      reset: () => set({ clears: {} }),
    }),
    { name: 'pjskb30:clears', partialize: ({ clears }) => ({ clears }) },
  ),
)
