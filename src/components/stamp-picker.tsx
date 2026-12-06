import { useQuery } from '@tanstack/react-query'
import { useDeferredValue, useMemo, useState } from 'react'
import {
  PickerMessage,
  SearchField,
  INSERT_SERVERS,
  ServerSwitch,
} from '@/components/picker-toolbar'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useVirtualGrid } from '@/hooks/use-virtual-grid'
import { fetchStamps, type Stamp, type StampCategory } from '@/lib/api'
import { useStickers } from '@/stores/stickers'

const COLUMNS = 5
const MIN_TILE = 88
const TILE = 112
const ALL = 'all'
const GROUPS: readonly { value: StampCategory; label: string }[] = [
  { value: 'character', label: 'Characters' },
  { value: 'text', label: 'Text' },
  { value: 'other', label: 'Other' },
]

interface StampPickerProps {
  busy: boolean
  onPick: (stamp: Stamp) => void
}

export function StampPicker({ busy, onPick }: StampPickerProps) {
  const region = useStickers((s) => s.region)
  const setRegion = useStickers((s) => s.setRegion)
  const [character, setCharacter] = useState(ALL)
  const [search, setSearch] = useState('')
  const query = useDeferredValue(search.trim().toLowerCase())
  const { data, error, isPending } = useQuery({
    queryKey: ['stamps', region],
    queryFn: () => fetchStamps(region),
    staleTime: 5 * 60 * 1000,
  })

  const shown = useMemo(() => {
    const group = GROUPS.find((g) => g.value === character)?.value
    const characterId = character === ALL || group ? null : Number(character)
    return (data?.stamps ?? []).filter(
      (stamp) =>
        (group === undefined || stamp.category === group) &&
        (characterId === null || stamp.characters.includes(characterId)) &&
        (!query || stamp.name.toLowerCase().includes(query)),
    )
  }, [data, character, query])

  const grid = useVirtualGrid({
    count: shown.length,
    minWidth: MIN_TILE,
    maxColumns: COLUMNS,
    rowHeight: (width) => Math.min(TILE, Math.round(width)),
  })
  const { columns, virtualizer } = grid

  return (
    <div className='grid gap-3'>
      <div className='flex flex-wrap items-center gap-2'>
        <ServerSwitch
          value={region}
          options={INSERT_SERVERS}
          onChange={(next) => {
            setRegion(next)
            setCharacter(ALL)
          }}
        />
        <Select value={character} onValueChange={setCharacter}>
          <SelectTrigger className='w-44' aria-label='Character'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All</SelectItem>
            {GROUPS.map((g) => (
              <SelectItem key={g.value} value={g.value}>
                {g.label}
              </SelectItem>
            ))}
            <SelectSeparator />
            {data?.characters.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <SearchField
          value={search}
          onChange={setSearch}
          label='Search stamps'
        />
      </div>
      <div
        ref={grid.ref}
        className='h-[min(28rem,50svh)] overflow-y-auto rounded-md border bg-muted/30'
      >
        {isPending || error || shown.length === 0 ? (
          <PickerMessage>
            {isPending
              ? 'Loading stamps...'
              : error
                ? error.message
                : 'No stamps match'}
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
                  .map((stamp) => (
                    <button
                      key={stamp.id}
                      type='button'
                      title={stamp.name}
                      disabled={busy}
                      onClick={() => onPick(stamp)}
                      className='flex items-center justify-center rounded-md p-1.5 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-60'
                    >
                      <img
                        src={stamp.url}
                        alt={stamp.name}
                        loading='lazy'
                        decoding='async'
                        draggable={false}
                        className='max-h-full max-w-full object-contain'
                      />
                    </button>
                  ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
