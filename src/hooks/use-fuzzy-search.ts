import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { searchMusics } from '@/lib/api'

const DEBOUNCE_MS = 250
const MIN_LENGTH = 2

interface FuzzySearch {
  ranks: ReadonlyMap<number, number> | null
  searching: boolean
}

export function useFuzzySearch(query: string): FuzzySearch {
  const [settled, setSettled] = useState(query)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(query), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [query])

  const active = query.length >= MIN_LENGTH
  const current = active && settled === query
  const { data, isFetching } = useQuery({
    queryKey: ['music-search', settled],
    queryFn: ({ signal }) => searchMusics(settled, signal),
    enabled: current,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  })
  const ranks = useMemo(
    () => (data ? new Map(data.map((id, rank) => [id, rank])) : null),
    [data],
  )
  return {
    ranks: current ? ranks : null,
    searching: active && (!current || isFetching),
  }
}
