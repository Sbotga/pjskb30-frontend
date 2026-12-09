import { LogOut } from 'lucide-react'
import { DiscordIcon } from '@/components/discord-icon'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { useSyncEnabled } from '@/hooks/use-sync-enabled'
import { loginUrl } from '@/lib/sync'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'
import { type SyncPhase, useSyncState } from '@/stores/sync-state'

const PHASE_TEXT: Record<SyncPhase, string> = {
  idle: 'Your selections are synced.',
  syncing: 'Syncing your selections…',
  synced: 'Your selections are synced.',
  error: "Sync failed. We'll try again when you change your selections again.",
}

const PHASE_DOT: Record<SyncPhase, string> = {
  idle: 'bg-muted-foreground',
  syncing: 'bg-amber-500',
  synced: 'bg-emerald-500',
  error: 'bg-destructive',
}

export function SyncButton() {
  const enabled = useSyncEnabled()
  const token = useAuth((s) => s.token)
  const user = useAuth((s) => s.user)
  const logout = useAuth((s) => s.logout)
  const phase = useSyncState((s) => s.phase)

  if (!enabled) return null

  if (!token || !user) {
    return (
      <Button
        variant='outline'
        size='sm'
        onClick={() => {
          window.location.href = loginUrl()
        }}
      >
        <DiscordIcon className='size-4' />
        <span className='max-sm:sr-only'>Log in to sync</span>
      </Button>
    )
  }

  const name = user.global_name || user.username

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant='ghost' size='sm' aria-label='Account'>
          <img
            src={user.avatar_url}
            alt=''
            className='size-5 rounded-full'
            width={20}
            height={20}
          />
          <span className='max-w-28 truncate max-sm:sr-only'>{name}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align='end'
        collisionPadding={8}
        className='grid w-72 max-w-[calc(100vw-1rem)] gap-3'
      >
        <div className='flex items-center gap-2.5'>
          <img
            src={user.avatar_url}
            alt=''
            className='size-9 rounded-full'
            width={36}
            height={36}
          />
          <div className='min-w-0'>
            <p className='truncate text-sm font-medium'>{name}</p>
            <p className='truncate text-xs text-muted-foreground'>
              Signed in with Discord
            </p>
          </div>
        </div>
        <div className='flex items-center gap-2 text-xs text-muted-foreground'>
          <span
            className={cn('size-2 shrink-0 rounded-full', PHASE_DOT[phase])}
          />
          <span>{PHASE_TEXT[phase]}</span>
        </div>
        <Button variant='secondary' size='sm' onClick={logout}>
          <LogOut />
          Log out
        </Button>
      </PopoverContent>
    </Popover>
  )
}
