import { X } from 'lucide-react'
import { type ReactNode, useEffect } from 'react'
import { Button } from '@/components/ui/button'

interface FullscreenViewProps {
  onClose: () => void
  children: ReactNode
}

export function FullscreenView({ onClose, children }: FullscreenViewProps) {
  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) onClose()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.fullscreenElement) onClose()
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  const close = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else onClose()
  }

  return (
    <div
      role='dialog'
      aria-modal='true'
      aria-label='Image preview'
      className='fixed inset-0 z-50 bg-muted'
    >
      {children}
      <Button
        variant='secondary'
        size='icon'
        className='absolute top-3 right-3 shadow-sm'
        aria-label='Close full screen'
        onClick={close}
      >
        <X />
      </Button>
    </div>
  )
}
