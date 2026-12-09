import { useQuery } from '@tanstack/react-query'
import { fetchSyncEnabled } from '@/lib/sync'

export function useSyncEnabled(): boolean {
  const { data } = useQuery({
    queryKey: ['sync-enabled'],
    queryFn: fetchSyncEnabled,
    staleTime: Number.POSITIVE_INFINITY,
  })
  return data ?? false
}
