import type { Chart, Difficulty } from '@/lib/api'
import { chartTitle } from '@/lib/charts'
import type { Clear } from '@/stores/clears'
import type {
  Filters,
  SelectionFilter,
  SortDir,
  SortKey,
} from '@/stores/filters'
import type { TitleLanguage } from '@/stores/settings'

const DIFFICULTY_ORDER: Record<Difficulty, number> = {
  hard: 0,
  expert: 1,
  master: 2,
  append: 3,
}

const SELECTION_MATCHES: Record<
  SelectionFilter,
  (clear: Clear | undefined) => boolean
> = {
  all: () => true,
  selected: (clear) => clear !== undefined,
  unselected: (clear) => clear === undefined,
  ap: (clear) => clear === 'ap',
  fc: (clear) => clear === 'fc',
  'non-ap': (clear) => clear !== 'ap',
}

export function matchesFilters(
  chart: Chart,
  { difficulty, selection, constantMin, constantMax, servers }: Filters,
  clears: Readonly<Record<string, Clear>>,
): boolean {
  return (
    (difficulty === 'all' || chart.difficulty === difficulty) &&
    (constantMin === null || chart.constant >= constantMin) &&
    (constantMax === null || chart.constant <= constantMax) &&
    SELECTION_MATCHES[selection](clears[chart.id]) &&
    chart.servers.some((server) => servers.includes(server))
  )
}

export const matchesQuery = (chart: Chart, query: string): boolean =>
  !query ||
  chart.title.toLowerCase().includes(query) ||
  chart.title_original.toLowerCase().includes(query)

function compare(
  key: SortKey,
  a: Chart,
  b: Chart,
  language: TitleLanguage,
): number {
  switch (key) {
    case 'constant':
      return a.constant - b.constant
    case 'title':
      return chartTitle(a, language).localeCompare(chartTitle(b, language))
  }
}

export function sortCharts(
  charts: Chart[],
  key: SortKey,
  dir: SortDir,
  language: TitleLanguage,
): Chart[] {
  const sign = dir === 'asc' ? 1 : -1
  return charts.sort(
    (a, b) =>
      sign * compare(key, a, b, language) ||
      DIFFICULTY_ORDER[a.difficulty] - DIFFICULTY_ORDER[b.difficulty],
  )
}
