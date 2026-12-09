import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { SyncUser } from '@/lib/sync'

interface AuthState {
  token: string | null
  user: SyncUser | null
  setSession: (token: string, user: SyncUser) => void
  logout: () => void
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      setSession: (token, user) => set({ token, user }),
      logout: () => set({ token: null, user: null }),
    }),
    {
      name: 'pjskb30:auth',
      partialize: ({ token, user }) => ({ token, user }),
    },
  ),
)
