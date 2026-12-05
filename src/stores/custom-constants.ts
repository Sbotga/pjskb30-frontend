import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface CustomConstant {
  constant?: number
  name?: string
}

export type CustomConstants = Readonly<Record<string, CustomConstant>>

interface CustomConstantsState {
  constants: CustomConstants
  url: string
  setConstants: (constants: CustomConstants) => void
  setUrl: (url: string) => void
}

export const useCustomConstants = create<CustomConstantsState>()(
  persist(
    (set) => ({
      constants: {},
      url: '',
      setConstants: (constants) => set({ constants }),
      setUrl: (url) => set({ url }),
    }),
    {
      name: 'pjskb30:custom-constants',
      partialize: ({ constants, url }) => ({ constants, url }),
    },
  ),
)
