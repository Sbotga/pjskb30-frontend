import { useQuery } from '@tanstack/react-query'
import { useDeferredValue, useMemo, useState } from 'react'
import { PickerMessage, SearchField } from '@/components/picker-toolbar'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useVirtualGrid } from '@/hooks/use-virtual-grid'
import { type Decal, fetchDecals } from '@/lib/api'

const COLUMNS = 5
const MIN_TILE = 88
const TILE = 112
const ALL = 'all'

interface DecalPickerProps {
  busy: boolean
  onPick: (decal: Decal) => void
}

export function DecalPicker({ busy, onPick }: DecalPickerProps) {
  const [unit, setUnit] = useState(ALL)
  const [search, setSearch] = useState('')
  const query = useDeferredValue(search.trim().toLowerCase())
  const { data, error, isPending } = useQuery({
    queryKey: ['decals'],
    queryFn: fetchDecals,
    staleTime: 5 * 60 * 1000,
  })

  const shown = useMemo(
    () =>
      (data?.decals ?? []).filter(
        (decal) =>
          (unit === ALL || decal.unit === unit) &&
          (!query || decal.name.toLowerCase().includes(query)),
      ),
    [data, unit, query],
  )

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
        <Select value={unit} onValueChange={setUnit}>
          <SelectTrigger className='w-52' aria-label='Unit'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All units</SelectItem>
            {data?.units.map((u) => (
              <SelectItem key={u.id} value={u.id}>
                {u.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <SearchField
          value={search}
          onChange={setSearch}
          label='Search decals'
        />
      </div>
      <div
        ref={grid.ref}
        className='h-[min(28rem,50svh)] overflow-y-auto rounded-md border bg-muted/30'
      >
        {isPending || error || shown.length === 0 ? (
          <PickerMessage>
            {isPending
              ? 'Loading decals...'
              : error
                ? error.message
                : 'No decals match'}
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
                  .map((decal) => (
                    <button
                      key={decal.id}
                      type='button'
                      title={decal.name}
                      disabled={busy}
                      onClick={() => onPick(decal)}
                      className='flex items-center justify-center rounded-md p-1.5 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-60'
                    >
                      <img
                        src={decal.url}
                        alt={decal.name}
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
