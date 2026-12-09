import type { ReactNode } from 'react'
import { SettingsMenu } from '@/components/settings-menu'
import { SyncButton } from '@/components/sync-button'
import { followPageLink, PAGE_PATHS, type Page, usePage } from '@/lib/pages'
import { cn } from '@/lib/utils'

const PAGES: readonly { page: Page; label: string }[] = [
  { page: 'b30', label: 'Best 30' },
  { page: 'profile', label: 'Profile' },
]

export function AppHeader({ children }: { children?: ReactNode }) {
  const current = usePage()
  return (
    <header className='flex h-12 shrink-0 items-center gap-4 border-b px-4'>
      <h1 className='font-semibold max-sm:sr-only'>PJSK Best 30</h1>
      <nav aria-label='Pages' className='flex items-center gap-1'>
        {PAGES.map(({ page, label }) => (
          <a
            key={page}
            href={PAGE_PATHS[page]}
            aria-current={page === current ? 'page' : undefined}
            onClick={(event) => followPageLink(event, page)}
            className={cn(
              'rounded-md px-2.5 py-1 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
              page === current
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </a>
        ))}
      </nav>
      <div className='ml-auto flex items-center gap-2'>
        {children}
        <SyncButton />
        <SettingsMenu page={current} />
      </div>
    </header>
  )
}
