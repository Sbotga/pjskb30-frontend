import { useMediaQuery } from '@/hooks/use-media-query'

export const useCompactLayout = (): boolean =>
  useMediaQuery('(max-width: 767px), (max-height: 559px)')
