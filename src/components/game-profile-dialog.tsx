import { Loader2 } from 'lucide-react'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { fetchGameProfile, type GameProfile, type Region } from '@/lib/api'

// longest int64
const GAME_ID_LENGTH = 19
const ERRORS = {
  notFound: 'Game profile not found.',
  offline: 'No server connectivity. Check your internet connection.',
} as const

interface GameProfileDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  region: Region
  onLoad: (profile: GameProfile) => void
}

export function GameProfileDialog({
  open,
  onOpenChange,
  region,
  onLoad,
}: GameProfileDialogProps) {
  const id = useId()
  const [gameId, setGameId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<keyof typeof ERRORS | null>(null)
  const request = useRef<AbortController | null>(null)

  useEffect(() => {
    if (open) return
    request.current?.abort()
    setBusy(false)
    setError(null)
  }, [open])

  const load = async (event: FormEvent) => {
    event.preventDefault()
    if (!gameId || busy) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError(null)
    let profile: GameProfile | null
    try {
      profile = await fetchGameProfile(region, gameId, controller.signal)
    } catch {
      if (controller.signal.aborted) return
      setBusy(false)
      setError('offline')
      return
    }
    if (controller.signal.aborted) return
    setBusy(false)
    if (!profile) {
      setError('notFound')
      return
    }
    onLoad(profile)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-sm'>
        <DialogHeader>
          <DialogTitle>From Game ID</DialogTitle>
          <DialogDescription className='sr-only'>
            Load your leader card, name and honors from your game profile.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={load} className='grid gap-4'>
          <div className='grid gap-1.5'>
            <label
              htmlFor={id}
              className='text-xs font-semibold text-muted-foreground'
            >
              Input Game ID
            </label>
            <Input
              id={id}
              value={gameId}
              inputMode='numeric'
              autoComplete='off'
              maxLength={GAME_ID_LENGTH}
              aria-invalid={error !== null}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={(event) => {
                setGameId(event.target.value.replace(/\D/g, ''))
                setError(null)
              }}
            />
            {error && (
              <p id={`${id}-error`} className='text-sm text-destructive'>
                {ERRORS[error]}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type='submit' disabled={!gameId || busy}>
              {busy && <Loader2 className='animate-spin' />}
              Load
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
