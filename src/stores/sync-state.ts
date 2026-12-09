import { create } from 'zustand'

export type SyncPhase = 'idle' | 'syncing' | 'synced' | 'error'

interface SyncStateStore {
  phase: SyncPhase
  setPhase: (phase: SyncPhase) => void
}

export const useSyncState = create<SyncStateStore>((set) => ({
  phase: 'idle',
  setPhase: (phase) => set({ phase }),
}))
