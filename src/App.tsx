import { useEffect } from 'react'
import { SyncManager } from '@/components/sync-manager'
import { useSiteTheme } from '@/hooks/use-site-theme'
import { PAGE_TITLES, usePage } from '@/lib/pages'
import { B30Page } from '@/pages/b30-page'
import { ProfilePage } from '@/pages/profile-page'

export default function App() {
  useSiteTheme()
  const page = usePage()

  useEffect(() => {
    document.title = PAGE_TITLES[page]
  }, [page])

  return (
    <>
      {page === 'profile' ? <ProfilePage /> : <B30Page />}
      <SyncManager />
    </>
  )
}
