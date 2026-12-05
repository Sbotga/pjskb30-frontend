import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { type Chart, fetchUnratedCharts } from '@/lib/api'
import { applyCustomConstants } from '@/lib/custom-constants'
import { useCustomConstants } from '@/stores/custom-constants'

const REFRESH_MS = 5 * 60 * 1000

export const useUnratedCharts = (enabled = true) =>
  useQuery({
    queryKey: ['unrated-charts'],
    queryFn: fetchUnratedCharts,
    enabled,
    refetchInterval: REFRESH_MS,
    staleTime: REFRESH_MS,
  })

export function useCustomCharts(
  charts: readonly Chart[] | undefined,
): readonly Chart[] | undefined {
  const custom = useCustomConstants((s) => s.constants)
  const needsUnrated = useMemo(() => {
    if (!charts) return false
    const rated = new Set(charts.map((chart) => chart.id))
    return Object.keys(custom).some((id) => !rated.has(id))
  }, [charts, custom])
  const unrated = useUnratedCharts(needsUnrated)
  const waiting = needsUnrated && unrated.isPending
  return useMemo(
    () =>
      charts && !waiting
        ? applyCustomConstants(charts, custom, unrated.data?.charts)
        : undefined,
    [charts, custom, unrated.data, waiting],
  )
}
