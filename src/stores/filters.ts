import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Difficulty, Region } from '@/lib/api'

export type DifficultyFilter = 'all' | Difficulty
export type SelectionFilter =
  | 'all'
  | 'selected'
  | 'unselected'
  | 'ap'
  | 'fc'
  | 'non-ap'
export type SortKey = 'constant' | 'title'
export type SortDir = 'asc' | 'desc'

export interface Filters {
  difficulty: DifficultyFilter
  selection: SelectionFilter
  constantMin: number | null
  constantMax: number | null
  servers: readonly Region[]
}

interface Sort {
  sortKey: SortKey
  sortDir: SortDir
}

export const SERVERS: readonly Region[] = ['en', 'jp', 'cn', 'tw', 'kr']

const FILTER_DEFAULTS: Filters = {
  difficulty: 'all',
  selection: 'all',
  constantMin: null,
  constantMax: null,
  servers: SERVERS,
}
const SORT_DEFAULTS: Sort = { sortKey: 'constant', sortDir: 'desc' }

const flip = (dir: SortDir): SortDir => (dir === 'asc' ? 'desc' : 'asc')
const ascendsNaturally = (key: SortKey): boolean => key === 'title'

interface FiltersState extends Filters, Sort {
  update: (patch: Partial<Filters>) => void
  setSortKey: (key: SortKey) => void
  toggleSortDir: () => void
  clearFilters: () => void
}

export const useFilters = create<FiltersState>()(
  persist(
    (set) => ({
      ...FILTER_DEFAULTS,
      ...SORT_DEFAULTS,
      update: (patch) => set(patch),
      setSortKey: (sortKey) =>
        set((s) => ({
          sortKey,
          sortDir:
            ascendsNaturally(s.sortKey) === ascendsNaturally(sortKey)
              ? s.sortDir
              : flip(s.sortDir),
        })),
      toggleSortDir: () => set((s) => ({ sortDir: flip(s.sortDir) })),
      clearFilters: () => set(FILTER_DEFAULTS),
    }),
    {
      name: 'pjskb30:filters',
      partialize: ({
        update,
        setSortKey,
        toggleSortDir,
        clearFilters,
        ...state
      }) => state,
    },
  ),
)

export const isFiltered = (f: Filters): boolean =>
  f.difficulty !== 'all' ||
  f.selection !== 'all' ||
  f.constantMin !== null ||
  f.constantMax !== null ||
  SERVERS.some((server) => !f.servers.includes(server))
