import { ExternalLink, Heart } from 'lucide-react'
import { CustomConstantsDialog } from '@/components/custom-constants-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import type { Chart } from '@/lib/api'

interface Credit {
  name: string
  github: string
  note: string
}

const CREDITS: readonly Credit[] = [
  {
    name: 'Amia',
    github: 'aamiaa',
    note: 'Made the honors and coop-style image generator.',
  },
]

export function AppFooter({
  official,
}: {
  official: readonly Chart[] | undefined
}) {
  return (
    <footer className='flex h-9 shrink-0 items-center justify-between border-t px-3'>
      <CustomConstantsDialog official={official} />
      <Dialog>
        <DialogTrigger asChild>
          <Button
            variant='ghost'
            size='xs'
            className='text-muted-foreground hover:text-foreground'
          >
            <Heart />
            Credits
          </Button>
        </DialogTrigger>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>Credits</DialogTitle>
            <DialogDescription className='sr-only'>
              People who helped make PJSK Best 30.
            </DialogDescription>
          </DialogHeader>
          <ul className='grid gap-1'>
            {CREDITS.map((credit) => (
              <li key={credit.github}>
                <a
                  href={`https://github.com/${credit.github}`}
                  target='_blank'
                  rel='noreferrer'
                  className='-mx-2 flex items-center gap-3 rounded-md p-2 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden'
                >
                  <img
                    src={`https://github.com/${credit.github}.png?size=96`}
                    alt=''
                    className='size-12 shrink-0 rounded-full bg-muted'
                  />
                  <span className='grid gap-0.5'>
                    <span className='inline-flex items-center gap-1 font-medium'>
                      {credit.name}
                      <ExternalLink className='size-3.5 text-muted-foreground' />
                    </span>
                    <span className='text-sm text-muted-foreground'>
                      {credit.note}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </footer>
  )
}
