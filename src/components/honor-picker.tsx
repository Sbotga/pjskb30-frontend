import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Loader2, Minus, Plus } from 'lucide-react'
import {
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  PickerMessage,
  SearchField,
  ServerSwitch,
} from '@/components/picker-toolbar'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { useVirtualGrid } from '@/hooks/use-virtual-grid'
import {
  fetchHonors,
  type Honor,
  type HonorKind,
  type HonorPick,
  type HonorSlot,
  honorImageUrl,
  type Region,
} from '@/lib/api'
import { cn } from '@/lib/utils'

const LAYOUTS: Record<
  HonorSlot,
  {
    columns: number
    minWidth: number
    image: number
    ratio: number
    aspect: string
  }
> = {
  main: {
    columns: 2,
    minWidth: 220,
    image: 62,
    ratio: 80 / 380,
    aspect: 'aspect-[380/80]',
  },
  sub: {
    columns: 3,
    minWidth: 120,
    image: 80,
    ratio: 80 / 180,
    aspect: 'aspect-[180/80]',
  },
}
const TILE_PADDING = 12
const TILE_EXTRA = 30
const ALL = 'all'
const KINDS: readonly { value: HonorKind; label: string }[] = [
  { value: 'event', label: 'Events' },
  { value: 'rank_match', label: 'Ranked match' },
  { value: 'achievement', label: 'Achievements' },
  { value: 'character', label: 'Characters' },
  { value: 'birthday', label: 'Birthdays' },
  { value: 'bonds', label: 'Bonds' },
]
const PREVIEW_DELAY = 200

export interface PickedHonor extends HonorPick {
  url: string
}

interface HonorPickerProps {
  region: Region
  onRegionChange?: (region: Region) => void
  slot?: HonorSlot
  action?: string
  busy: boolean
  onPick: (picked: PickedHonor) => void
}

export function HonorPicker({
  region,
  onRegionChange,
  slot = 'main',
  action = 'Insert',
  busy,
  onPick,
}: HonorPickerProps) {
  const layout = LAYOUTS[slot]
  const [kind, setKind] = useState<HonorKind | typeof ALL>(ALL)
  const [editing, setEditing] = useState<Honor | null>(null)
  const [search, setSearch] = useState('')
  const query = useDeferredValue(search.trim().toLowerCase())
  const { data, error, isPending } = useQuery({
    queryKey: ['honors', region],
    queryFn: () => fetchHonors(region),
    staleTime: 5 * 60 * 1000,
  })

  const kinds = useMemo(() => {
    const present = new Set(data?.honors.map((honor) => honor.kind))
    return KINDS.filter((k) => present.has(k.value))
  }, [data])

  const shown = useMemo(
    () =>
      (data?.honors ?? []).filter(
        (honor) =>
          (kind === ALL || honor.kind === kind) &&
          (!query ||
            honor.name.toLowerCase().includes(query) ||
            honor.group.toLowerCase().includes(query)),
      ),
    [data, kind, query],
  )

  const grid = useVirtualGrid({
    count: shown.length,
    minWidth: layout.minWidth,
    maxColumns: layout.columns,
    rowHeight: (width) =>
      Math.max(
        0,
        Math.min(
          layout.image,
          Math.floor((width - TILE_PADDING) * layout.ratio),
        ),
      ) + TILE_EXTRA,
  })
  const { columns, virtualizer, element: scroller } = grid
  const imageHeight = grid.rowHeight - TILE_EXTRA
  const savedScroll = useRef(0)

  useLayoutEffect(() => {
    if (!editing && scroller) scroller.scrollTop = savedScroll.current
  }, [editing, scroller])

  const open = (honor: Honor) => {
    savedScroll.current = scroller?.scrollTop ?? 0
    setEditing(honor)
  }

  return (
    <>
      <div className={cn('grid gap-3', editing && 'hidden')}>
        <div className='flex flex-wrap items-center gap-2'>
          {onRegionChange && (
            <ServerSwitch
              value={region}
              onChange={(next) => {
                onRegionChange(next)
                setKind(ALL)
              }}
            />
          )}
          <Select
            value={kind}
            onValueChange={(next) => setKind(next as HonorKind | typeof ALL)}
          >
            <SelectTrigger className='w-40' aria-label='Type'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All</SelectItem>
              {kinds.map((k) => (
                <SelectItem key={k.value} value={k.value}>
                  {k.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <SearchField
            value={search}
            onChange={setSearch}
            label='Search honors'
          />
        </div>
        <div
          ref={grid.ref}
          className='h-[min(28rem,50svh)] overflow-y-auto rounded-md border bg-muted/30'
        >
          {isPending || error || shown.length === 0 ? (
            <PickerMessage>
              {isPending
                ? 'Loading honors...'
                : error
                  ? error.message
                  : 'No honors match'}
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
                    .map((honor) => (
                      <HonorTile
                        key={honor.key}
                        honor={honor}
                        url={honorImageUrl(
                          region,
                          honor.key,
                          honor.max_count ?? 1,
                          slot,
                        )}
                        height={imageHeight}
                        onOpen={() => open(honor)}
                      />
                    ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {editing && (
        <HonorEditor
          key={editing.key}
          honor={editing}
          region={region}
          slot={slot}
          action={action}
          busy={busy}
          onBack={() => setEditing(null)}
          onPick={onPick}
        />
      )}
    </>
  )
}

const honorLabel = (honor: Honor): string =>
  honor.group && honor.group !== honor.name
    ? `${honor.group} · ${honor.name}`
    : honor.name

interface HonorTileProps {
  honor: Honor
  url: string
  height: number
  onOpen: () => void
}

function HonorTile({ honor, url, height, onOpen }: HonorTileProps) {
  const [state, setState] = useState<{ url: string; failed: boolean }>({
    url,
    failed: false,
  })
  const failed = state.url === url && state.failed
  const label = honorLabel(honor)

  return (
    <button
      type='button'
      title={label}
      disabled={failed}
      onClick={onOpen}
      className='flex min-w-0 flex-col justify-center gap-1 rounded-md p-1.5 text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-60'
    >
      <div
        className='w-full overflow-hidden rounded-md bg-muted'
        style={{ height }}
      >
        {failed ? (
          <span className='grid size-full place-items-center text-xs text-muted-foreground'>
            Not available yet
          </span>
        ) : (
          <img
            src={url}
            alt={label}
            loading='lazy'
            decoding='async'
            draggable={false}
            onError={() => setState({ url, failed: true })}
            className='size-full object-contain'
          />
        )}
      </div>
      <span className='truncate text-xs text-muted-foreground'>{label}</span>
    </button>
  )
}

interface HonorEditorProps {
  honor: Honor
  region: Region
  slot: HonorSlot
  action: string
  busy: boolean
  onBack: () => void
  onPick: (picked: PickedHonor) => void
}

function HonorEditor({
  honor,
  region,
  slot,
  action,
  busy,
  onBack,
  onPick,
}: HonorEditorProps) {
  const liveMaster = honor.min_count != null && honor.max_count != null
  const min = liveMaster ? (honor.min_count as number) : 1
  const max = liveMaster ? (honor.max_count as number) : honor.levels
  const [value, setValue] = useState(liveMaster ? max : 1)
  const [shownValue, setShownValue] = useState(value)
  const [loaded, setLoaded] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const url = honorImageUrl(region, honor.key, shownValue, slot)
  const adjustable = liveMaster || honor.levels > 1

  useEffect(() => {
    const timer = setTimeout(() => setShownValue(value), PREVIEW_DELAY)
    return () => clearTimeout(timer)
  }, [value])

  const change = (next: number) => setValue(Math.min(Math.max(next, min), max))
  const ready = shownValue === value && loaded === url && failed !== url

  return (
    <div className='grid gap-4'>
      <div className='flex min-w-0 items-center gap-2'>
        <Button
          variant='ghost'
          size='icon-sm'
          aria-label='Back to honors'
          onClick={onBack}
        >
          <ArrowLeft />
        </Button>
        <div className='min-w-0'>
          <p className='truncate font-medium'>{honor.name}</p>
          {honor.group && honor.group !== honor.name && (
            <p className='truncate text-muted-foreground'>{honor.group}</p>
          )}
        </div>
      </div>
      <div
        className={cn(
          'relative mx-auto grid w-full place-items-center',
          LAYOUTS[slot].aspect,
          slot === 'sub' && 'max-w-xs',
        )}
      >
        {failed === url ? (
          <span className='text-muted-foreground'>Not available yet</span>
        ) : (
          <img
            src={url}
            alt={honorLabel(honor)}
            draggable={false}
            onLoad={() => setLoaded(url)}
            onError={() => setFailed(url)}
            className='size-full object-contain'
          />
        )}
        {!ready && failed !== url && (
          <Loader2 className='absolute size-6 animate-spin text-muted-foreground' />
        )}
      </div>
      {adjustable && (
        <div className='grid gap-2'>
          <div className='flex items-center justify-between'>
            <span>{liveMaster ? 'Clears' : 'Level'}</span>
            <span className='tabular-nums'>
              {liveMaster ? value : `${value} / ${honor.levels}`}
            </span>
          </div>
          <div className='flex items-center gap-2'>
            <Button
              variant='outline'
              size='icon-sm'
              aria-label={liveMaster ? 'Fewer clears' : 'Lower level'}
              disabled={value <= min}
              onClick={() => change(value - 1)}
            >
              <Minus />
            </Button>
            <Slider
              aria-label={liveMaster ? 'Clears' : 'Level'}
              className='flex-1'
              min={min}
              max={max}
              step={1}
              value={[value]}
              onValueChange={([next]) => change(next)}
            />
            <Button
              variant='outline'
              size='icon-sm'
              aria-label={liveMaster ? 'More clears' : 'Raise level'}
              disabled={value >= max}
              onClick={() => change(value + 1)}
            >
              <Plus />
            </Button>
          </div>
        </div>
      )}
      <div className='flex justify-end'>
        <Button
          disabled={busy || !ready}
          onClick={() => onPick({ key: honor.key, level: value, url })}
        >
          {action}
        </Button>
      </div>
    </div>
  )
}
