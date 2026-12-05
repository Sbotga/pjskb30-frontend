import { useDeferredValue, useMemo, useState } from 'react'
import {
  PickerMessage,
  SearchField,
  ServerSwitch,
} from '@/components/picker-toolbar'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useProfileCatalog } from '@/hooks/use-profile-catalog'
import { useVirtualGrid } from '@/hooks/use-virtual-grid'
import type { CardRarity, ProfileCard, Region } from '@/lib/api'
import { cn } from '@/lib/utils'

const COLUMNS = 5
const THUMB = 96
const MIN_TILE = 84
const TILE_PADDING = 12
const ALL = 'all'
const RARITIES: readonly { value: CardRarity; label: string }[] = [
  { value: 'rarity_4', label: '4★' },
  { value: 'rarity_birthday', label: 'Birthday' },
  { value: 'rarity_3', label: '3★' },
  { value: 'rarity_2', label: '2★' },
  { value: 'rarity_1', label: '1★' },
]

interface CardPickerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  region: Region
  onRegionChange: (region: Region) => void
  selected: number | null
  onPick: (card: ProfileCard) => void
}

export function CardPickerDialog({
  open,
  onOpenChange,
  region,
  onRegionChange,
  selected,
  onPick,
}: CardPickerDialogProps) {
  const { data, error, isPending } = useProfileCatalog(region, open)
  const [character, setCharacter] = useState(ALL)
  const [rarity, setRarity] = useState<CardRarity | typeof ALL>(ALL)
  const [search, setSearch] = useState('')
  const query = useDeferredValue(search.trim().toLowerCase())

  const shown = useMemo(
    () =>
      (data?.cards ?? []).filter(
        (card) =>
          (character === ALL || card.character_id === Number(character)) &&
          (rarity === ALL || card.rarity === rarity) &&
          (!query || card.name.toLowerCase().includes(query)),
      ),
    [data, character, rarity, query],
  )
  const names = useMemo(
    () => new Map(data?.characters.map((c) => [c.id, c.name])),
    [data],
  )

  const grid = useVirtualGrid({
    count: shown.length,
    minWidth: MIN_TILE,
    maxColumns: COLUMNS,
    rowHeight: (width) =>
      Math.max(0, Math.min(THUMB, Math.floor(width - TILE_PADDING))) +
      TILE_PADDING,
  })
  const { columns, virtualizer } = grid
  const thumb = grid.rowHeight - TILE_PADDING

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>Choose a card</DialogTitle>
          <DialogDescription className='sr-only'>
            Choose the card shown on your profile.
          </DialogDescription>
        </DialogHeader>
        <div className='grid gap-3'>
          <div className='flex flex-wrap items-center gap-2'>
            <ServerSwitch
              value={region}
              onChange={(next) => {
                onRegionChange(next)
                setCharacter(ALL)
              }}
            />
            <Select value={character} onValueChange={setCharacter}>
              <SelectTrigger className='w-44' aria-label='Character'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All characters</SelectItem>
                {data?.characters.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={rarity}
              onValueChange={(next) => setRarity(next as CardRarity)}
            >
              <SelectTrigger className='w-32' aria-label='Rarity'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All rarities</SelectItem>
                {RARITIES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <SearchField
              value={search}
              onChange={setSearch}
              label='Search cards'
            />
          </div>
          <div
            ref={grid.ref}
            className='h-[min(28rem,50svh)] overflow-y-auto rounded-md border bg-muted/30'
          >
            {isPending || error || shown.length === 0 ? (
              <PickerMessage>
                {isPending
                  ? 'Loading cards...'
                  : error
                    ? error.message
                    : 'No cards match'}
              </PickerMessage>
            ) : (
              <div
                className='relative w-full'
                style={{ height: virtualizer.getTotalSize() }}
              >
                {virtualizer.getVirtualItems().map((row) => (
                  <div
                    key={row.key}
                    className='absolute inset-x-0 grid gap-1 px-1'
                    style={{
                      top: row.start,
                      height: grid.rowHeight,
                      gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                    }}
                  >
                    {shown
                      .slice(row.index * columns, (row.index + 1) * columns)
                      .map((card) => {
                        const label = `${names.get(card.character_id) ?? ''} · ${card.name}`
                        return (
                          <button
                            key={card.id}
                            type='button'
                            title={label}
                            aria-label={label}
                            aria-pressed={card.id === selected}
                            onClick={() => {
                              onPick(card)
                              onOpenChange(false)
                            }}
                            className={cn(
                              'flex items-center justify-center rounded-md p-1.5 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                              card.id === selected &&
                                'bg-primary/15 ring-2 ring-primary ring-inset',
                            )}
                          >
                            <img
                              src={card.trained_thumbnail ?? card.thumbnail}
                              alt=''
                              loading='lazy'
                              decoding='async'
                              draggable={false}
                              className='rounded-md object-cover'
                              style={{ width: thumb, height: thumb }}
                            />
                          </button>
                        )
                      })}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
