import { useEffect } from 'react'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useSettings } from '@/stores/settings'

export function useSiteTheme(): void {
  const theme = useSettings((s) => s.siteTheme)
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)')
  const dark = theme === 'dark' || (theme === 'system' && prefersDark)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])
}
