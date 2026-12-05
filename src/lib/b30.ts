import type { Chart } from '@/lib/api'
import type { Clear } from '@/stores/clears'

const FC_PENALTY = 1

export interface B30Entry {
  chart: Chart
  clear: Clear
  rating: number
  rank: number
  custom: boolean
}

export interface B30 {
  size: number
  entries: B30Entry[]
  rating: number
  ranks: ReadonlyMap<string, number>
  custom: boolean
}

interface Scored {
  chart: Chart
  clear: Clear
  rating: number
}

function best(
  charts: readonly Chart[],
  clears: Readonly<Record<string, Clear>>,
  size: number,
): Scored[] {
  const scored = charts.flatMap((chart) => {
    const clear = clears[chart.id]
    if (!clear) return []
    const rating = chart.constant - (clear === 'fc' ? FC_PENALTY : 0)
    return [{ chart, clear, rating }]
  })
  scored.sort(
    (a, b) => b.rating - a.rating || b.chart.constant - a.chart.constant,
  )
  return scored.slice(0, size)
}

export function computeB30(
  charts: readonly Chart[],
  clears: Readonly<Record<string, Clear>>,
  size: number,
  official: readonly Chart[] = charts,
): B30 {
  const constants = new Map(official.map((chart) => [chart.id, chart.constant]))
  const entries = best(charts, clears, size).map((entry, i) => ({
    ...entry,
    rank: i + 1,
    custom: constants.get(entry.chart.id) !== entry.chart.constant,
  }))
  const officialBest = official === charts ? null : best(official, clears, size)
  return {
    size,
    entries,
    rating: entries.reduce((sum, e) => sum + e.rating, 0) / size,
    ranks: new Map(entries.map((e) => [e.chart.id, e.rank])),
    custom:
      officialBest !== null &&
      (entries.length !== officialBest.length ||
        entries.some(
          (entry, i) =>
            entry.custom ||
            entry.chart.id !== officialBest[i]?.chart.id ||
            entry.rating !== officialBest[i]?.rating,
        )),
  }
}
