import { useQuery } from '@tanstack/react-query'
import { fetchProfileCatalog, type Region } from '@/lib/api'

export const useProfileCatalog = (region: Region, enabled = true) =>
  useQuery({
    queryKey: ['profile', region],
    queryFn: () => fetchProfileCatalog(region),
    staleTime: 5 * 60 * 1000,
    enabled,
  })
