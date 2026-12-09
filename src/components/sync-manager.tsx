import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useSyncEnabled } from '@/hooks/use-sync-enabled'
import {
  type Clears,
  clearCount,
  clearsEqual,
  fetchMe,
  fetchRemoteSave,
  mergeClears,
  putRemoteSave,
  SyncUnauthorized,
  takeTokenFromUrl,
} from '@/lib/sync'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'
import { useClears } from '@/stores/clears'
import { useSyncState } from '@/stores/sync-state'

const PUSH_DELAY = 1200

interface Conflict {
  device: Clears
  cloud: Clears
}

export function SyncManager() {
  const enabled = useSyncEnabled()
  const token = useAuth((s) => s.token)
  const setPhase = useSyncState((s) => s.setPhase)
  const [conflict, setConflict] = useState<Conflict | null>(null)

  // token we have begun reconciling (survives StrictMode double-mount)
  const startedRef = useRef<string | null>(null)
  // token whose reconcile has finished, so ongoing edits are safe to push
  const settledRef = useRef<string | null>(null)
  const pushTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // pick up the session token Discord leaves in the URL after login
  useEffect(() => {
    const { token: fresh, error } = takeTokenFromUrl()
    if (error) {
      toast.error('Discord login failed. Please try again.')
      return
    }
    if (!fresh) return
    fetchMe(fresh).then((user) => {
      if (!user) {
        toast.error('Login failed. Please try again.')
        return
      }
      useAuth.getState().setSession(fresh, user)
      toast.success(`Signed in as ${user.global_name ?? user.username}`)
    })
  }, [])

  // reconcile this device against the account's cloud save, once per token
  useEffect(() => {
    if (!enabled) return
    if (!token) {
      startedRef.current = null
      settledRef.current = null
      setPhase('idle')
      return
    }
    if (startedRef.current === token) return
    startedRef.current = token
    settledRef.current = null

    const tok = token
    void (async () => {
      setPhase('syncing')
      let remote: Awaited<ReturnType<typeof fetchRemoteSave>>
      try {
        remote = await fetchRemoteSave(tok)
      } catch (e) {
        if (e instanceof SyncUnauthorized) {
          useAuth.getState().logout()
          setPhase('idle')
          toast.error('Your session expired. Please log in again.')
        } else {
          setPhase('error')
        }
        return
      }
      const device = useClears.getState().clears
      if (!remote.exists) {
        try {
          await putRemoteSave(tok, device)
          settledRef.current = tok
          setPhase('synced')
          toast.success('Your selections are now synced to this account')
        } catch {
          setPhase('error')
        }
        return
      }
      if (clearsEqual(device, remote.clears)) {
        settledRef.current = tok
        setPhase('synced')
        return
      }
      setConflict({ device, cloud: remote.clears })
    })()
  }, [enabled, token, setPhase])

  // after reconciling, push later edits to the cloud (debounced)
  useEffect(() => {
    if (!enabled || !token) return
    const unsub = useClears.subscribe((state, prev) => {
      if (state.clears === prev.clears) return
      if (settledRef.current !== token) return
      if (pushTimer.current) clearTimeout(pushTimer.current)
      setPhase('syncing')
      const next = state.clears
      pushTimer.current = setTimeout(() => {
        putRemoteSave(token, next)
          .then(() => setPhase('synced'))
          .catch(() => setPhase('error'))
      }, PUSH_DELAY)
    })
    return () => {
      unsub()
      if (pushTimer.current) clearTimeout(pushTimer.current)
    }
  }, [enabled, token, setPhase])

  const resolve = (choice: 'device' | 'cloud' | 'merge') => {
    if (!conflict) return
    const tok = useAuth.getState().token
    if (!tok) {
      setConflict(null)
      return
    }
    let push: Clears | null = null
    if (choice === 'device') {
      push = conflict.device
    } else if (choice === 'cloud') {
      useClears.getState().replace(conflict.cloud)
    } else {
      const merged = mergeClears(conflict.device, conflict.cloud)
      useClears.getState().replace(merged)
      push = merged
    }
    settledRef.current = tok
    setConflict(null)
    if (push) {
      setPhase('syncing')
      putRemoteSave(tok, push)
        .then(() => setPhase('synced'))
        .catch(() => setPhase('error'))
    } else {
      setPhase('synced')
    }
  }

  const deviceCount = conflict ? clearCount(conflict.device) : 0
  const cloudCount = conflict ? clearCount(conflict.cloud) : 0
  const mergedCount = conflict
    ? clearCount(mergeClears(conflict.device, conflict.cloud))
    : 0

  return (
    <Dialog open={conflict !== null}>
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        className='gap-4'
      >
        <DialogHeader>
          <DialogTitle>Sync your selections</DialogTitle>
          <DialogDescription>
            This device and your account have different saved selections. Choose
            how you want to fix this desync.
          </DialogDescription>
        </DialogHeader>
        <div className='grid gap-2'>
          <ChoiceButton
            label='Merge'
            detail={`Combine into ${mergedCount} selections and keep higher if they're different (AP kept over FC over no selection).`}
            recommended
            onClick={() => resolve('merge')}
          />
          <ChoiceButton
            label='Keep this device'
            detail={`Use this device's ${deviceCount} selections and replace existing ${cloudCount} selections in your account.`}
            onClick={() => resolve('device')}
          />
          <ChoiceButton
            label='Keep your account'
            detail={`Replace this device's ${deviceCount} selections with the ${cloudCount} selections in your account.`}
            onClick={() => resolve('cloud')}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}

function ChoiceButton({
  label,
  detail,
  recommended = false,
  onClick,
}: {
  label: string
  detail: string
  recommended?: boolean
  onClick: () => void
}) {
  return (
    <Button
      variant='outline'
      onClick={onClick}
      className={cn(
        'h-auto flex-col items-start gap-0.5 whitespace-normal py-2 text-left',
        recommended && 'border-primary',
      )}
    >
      <span className='flex items-center gap-2 font-medium'>
        {label}
        {recommended && (
          <span className='rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary'>
            Recommended
          </span>
        )}
      </span>
      <span className='text-xs font-normal text-muted-foreground'>
        {detail}
      </span>
    </Button>
  )
}
