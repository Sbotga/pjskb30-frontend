import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { Fragment, useDeferredValue, useEffect, useMemo, useState } from 'react'
import {
  PickerMessage,
  SearchField,
  ServerSwitch,
} from '@/components/picker-toolbar'
import { Button } from '@/components/ui/button'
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
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useProfileCatalog } from '@/hooks/use-profile-catalog'
import { useVirtualGrid } from '@/hooks/use-virtual-grid'
import {
  type Character,
  fetchFramePartLayout,
  frameImageUrl,
  framePartImageUrl,
  type ProfileFrame,
  type Region,
} from '@/lib/api'
import { frameParts } from '@/lib/profile'
import { cn } from '@/lib/utils'

const COLUMNS = 6
const MIN_TILE = 72
const MAX_THUMB = 96
const TILE_PADDING = 12
const FRAME_ASPECT = 788 / 372
const ALL = 'all'
const ANY_CHARACTER = 'characters'
const GROUP_PREFIX = 'group-'
const HITBOX_PADDING = 12
const BASE_SLOT = 0

const frameLabel = (frame: ProfileFrame): string =>
  frame.description ? `${frame.name}\n${frame.description}` : frame.name

function matchesFilter(frame: ProfileFrame, filter: string): boolean {
  if (filter === ALL) return true
  if (filter === ANY_CHARACTER) return frame.character_id !== null
  if (filter.startsWith(GROUP_PREFIX)) {
    return frame.group_id === Number(filter.slice(GROUP_PREFIX.length))
  }
  return frame.character_id === Number(filter)
}

interface FramePickerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  region: Region
  onRegionChange: (region: Region) => void
  selected: number | null
  selectedParts: readonly number[] | null
  onPick: (frame: ProfileFrame, parts: number[] | null) => void
}

export function FramePickerDialog({
  open,
  onOpenChange,
  region,
  onRegionChange,
  selected,
  selectedParts,
  onPick,
}: FramePickerDialogProps) {
  const { data, error, isPending } = useProfileCatalog(region, open)
  const [filter, setFilter] = useState(ALL)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<ProfileFrame | null>(null)
  const query = useDeferredValue(search.trim().toLowerCase())

  const shown = useMemo(
    () =>
      (data?.frames ?? []).filter(
        (frame) =>
          matchesFilter(frame, filter) &&
          (!query ||
            frame.name.toLowerCase().includes(query) ||
            frame.description.toLowerCase().includes(query)),
      ),
    [data, filter, query],
  )
  const characters = useMemo(() => {
    const used = new Set(data?.frames.map((f) => f.character_id))
    return data?.characters.filter((c) => used.has(c.id)) ?? []
  }, [data])
  const groups = useMemo(() => {
    const frames = data?.frames ?? []
    const withCharacters = new Set(
      frames.filter((f) => f.character_id !== null).map((f) => f.group_id),
    )
    return [
      ...new Map(
        frames
          .filter((f) => !withCharacters.has(f.group_id))
          .map((f) => [f.group_id, f.group]),
      ),
    ]
  }, [data])

  const grid = useVirtualGrid({
    count: shown.length,
    minWidth: MIN_TILE,
    maxColumns: COLUMNS,
    rowHeight: (width) =>
      Math.round(
        Math.max(0, Math.min(MAX_THUMB, width - TILE_PADDING)) * FRAME_ASPECT,
      ) + TILE_PADDING,
  })
  const { columns, virtualizer } = grid
  const thumbWidth = (grid.rowHeight - TILE_PADDING) / FRAME_ASPECT

  const choose = (frame: ProfileFrame) => {
    if (frame.parts) {
      setEditing(frame)
      return
    }
    onPick(frame, null)
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setEditing(null)
        onOpenChange(next)
      }}
    >
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>Choose a frame</DialogTitle>
          <DialogDescription className='sr-only'>
            Choose the player frame shown around your profile.
          </DialogDescription>
        </DialogHeader>
        {editing ? (
          <FrameEditor
            key={editing.id}
            frame={editing}
            region={region}
            characters={data?.characters ?? []}
            initial={frameParts(
              editing,
              editing.id === selected ? selectedParts : null,
            )}
            onBack={() => setEditing(null)}
            onPick={(parts) => {
              onPick(editing, parts)
              setEditing(null)
              onOpenChange(false)
            }}
          />
        ) : (
          <div className='grid gap-3'>
            <div className='flex flex-wrap items-center gap-2'>
              <ServerSwitch
                value={region}
                onChange={(next) => {
                  onRegionChange(next)
                  setFilter(ALL)
                }}
              />
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger className='w-44' aria-label='Frames shown'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All</SelectItem>
                  {groups.map(([id, name]) => (
                    <SelectItem key={id} value={`${GROUP_PREFIX}${id}`}>
                      {name}
                    </SelectItem>
                  ))}
                  {characters.length > 0 && (
                    <>
                      <SelectItem value={ANY_CHARACTER}>
                        All characters
                      </SelectItem>
                      <SelectSeparator />
                      {characters.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </>
                  )}
                </SelectContent>
              </Select>
              <SearchField
                value={search}
                onChange={setSearch}
                label='Search frames'
              />
            </div>
            <div
              ref={grid.ref}
              className='h-[min(28rem,50svh)] overflow-y-auto rounded-md border bg-muted/30'
            >
              {isPending || error || shown.length === 0 ? (
                <PickerMessage>
                  {isPending
                    ? 'Loading frames...'
                    : error
                      ? error.message
                      : data?.frames.length
                        ? 'No frames match'
                        : `No player frames on the ${region.toUpperCase()} server yet.`}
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
                        .map((frame) => (
                          <button
                            key={frame.id}
                            type='button'
                            title={frameLabel(frame)}
                            aria-label={frameLabel(frame)}
                            aria-pressed={frame.id === selected}
                            onClick={() => choose(frame)}
                            className={cn(
                              'flex items-center justify-center rounded-md p-1.5 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                              frame.id === selected &&
                                'bg-primary/15 ring-2 ring-primary ring-inset',
                            )}
                          >
                            <img
                              src={frameImageUrl(
                                region,
                                frame.id,
                                frame.id === selected
                                  ? frameParts(frame, selectedParts)
                                  : (frame.parts?.default ?? null),
                              )}
                              alt=''
                              loading='lazy'
                              decoding='async'
                              draggable={false}
                              className='object-contain'
                              style={{
                                width: thumbWidth,
                                height: thumbWidth * FRAME_ASPECT,
                              }}
                            />
                          </button>
                        ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

interface FrameEditorProps {
  frame: ProfileFrame
  region: Region
  characters: readonly Character[]
  initial: number[] | null
  onBack: () => void
  onPick: (parts: number[]) => void
}

function FrameEditor({
  frame,
  region,
  characters,
  initial,
  onBack,
  onPick,
}: FrameEditorProps) {
  const [parts, setParts] = useState(initial ?? [])
  const [active, setActive] = useState<number | null>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const [loaded, setLoaded] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const layout = useQuery({
    queryKey: ['frame-parts', region, frame.id],
    queryFn: () => fetchFramePartLayout(region, frame.id),
    staleTime: Number.POSITIVE_INFINITY,
  })
  const url = frameImageUrl(region, frame.id, parts)
  const focused = hovered ?? active

  useEffect(() => {
    if (active === null) return
    const deselect = (event: PointerEvent) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest('[data-part-picker]')
      ) {
        setActive(null)
      }
    }
    document.addEventListener('pointerdown', deselect)
    return () => document.removeEventListener('pointerdown', deselect)
  }, [active])
  const choices = useMemo(
    () =>
      characters.filter((c) => frame.parts?.characters.includes(c.id) ?? false),
    [characters, frame],
  )
  const boxes = layout.data?.boxes ?? []
  const slots = useMemo(() => parts.map((_, slot) => slot), [parts])
  const activeBox = active === null ? undefined : boxes[active]
  const wide =
    activeBox && activeBox[2] - activeBox[0] > activeBox[3] - activeBox[1]

  return (
    <div className='grid gap-4'>
      <div className='flex min-w-0 items-center gap-2'>
        <Button
          variant='ghost'
          size='icon-sm'
          aria-label='Back to frames'
          onClick={onBack}
        >
          <ArrowLeft />
        </Button>
        <div className='min-w-0'>
          <p className='truncate font-medium'>{frame.name}</p>
          {frame.description && (
            <p className='text-sm text-muted-foreground'>{frame.description}</p>
          )}
        </div>
      </div>
      <div className='grid gap-4 sm:grid-cols-[auto_1fr]'>
        <div className='relative mx-auto grid h-[min(26rem,55svh)] aspect-[372/788] place-items-center'>
          {failed === url ? (
            <span className='text-sm text-muted-foreground'>
              Not available yet
            </span>
          ) : (
            <img
              src={url}
              alt={frame.name}
              draggable={false}
              onLoad={() => setLoaded(url)}
              onError={() => setFailed(url)}
              className={cn(
                'size-full object-contain transition-opacity',
                focused !== null && 'opacity-30',
              )}
            />
          )}
          {slots.map((slot) => {
            const layer = framePartImageUrl(
              region,
              frame.id,
              slot + 1,
              parts[slot],
              true,
            )
            const above = focused === BASE_SLOT && slot !== BASE_SLOT
            return (
              <Fragment key={slot}>
                {above && (
                  <span
                    className='pointer-events-none absolute inset-0 bg-background'
                    style={{
                      maskImage: `url(${layer})`,
                      maskSize: '100% 100%',
                      maskRepeat: 'no-repeat',
                    }}
                  />
                )}
                <img
                  src={layer}
                  alt=''
                  crossOrigin='anonymous'
                  draggable={false}
                  className={cn(
                    'pointer-events-none absolute inset-0 size-full object-contain opacity-0 transition-opacity',
                    focused === slot &&
                      'opacity-100 drop-shadow-[0_0_2px_var(--color-primary)]',
                    above && 'opacity-30',
                  )}
                />
              </Fragment>
            )
          })}
          {layout.data &&
            boxes.length === slots.length &&
            slots.map((slot) => {
              const [left, top, right, bottom] = boxes[slot]
              const { width, height } = layout.data
              const x = Math.max(0, left - HITBOX_PADDING)
              const y = Math.max(0, top - HITBOX_PADDING)
              return (
                <button
                  key={slot}
                  type='button'
                  aria-label={`Part ${slot + 1}`}
                  data-part-picker=''
                  aria-pressed={active === slot}
                  onClick={() => setActive((a) => (a === slot ? null : slot))}
                  onPointerEnter={() => setHovered(slot)}
                  onPointerLeave={() =>
                    setHovered((h) => (h === slot ? null : h))
                  }
                  className={cn(
                    'absolute cursor-pointer rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                    right - left < bottom - top && 'z-10',
                  )}
                  style={{
                    left: `${(x / width) * 100}%`,
                    top: `${(y / height) * 100}%`,
                    width: `${((Math.min(width, right + HITBOX_PADDING) - x) / width) * 100}%`,
                    height: `${((Math.min(height, bottom + HITBOX_PADDING) - y) / height) * 100}%`,
                  }}
                />
              )
            })}
          {loaded !== url && failed !== url && (
            <Loader2 className='absolute size-6 animate-spin text-muted-foreground' />
          )}
        </div>
        {active === null ? (
          <p className='grid h-[min(26rem,55svh)] place-items-center rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground'>
            {layout.error
              ? layout.error.message
              : 'Select part of the frame to change it.'}
          </p>
        ) : (
          <div
            data-part-picker=''
            className={cn(
              'grid h-[min(26rem,55svh)] content-start gap-1.5 overflow-y-auto rounded-md border bg-muted/30 p-1.5',
              wide
                ? 'grid-cols-2'
                : 'grid-cols-[repeat(auto-fill,minmax(1.75rem,1fr))]',
            )}
          >
            {choices.map((c) => (
              <button
                key={c.id}
                type='button'
                aria-pressed={parts[active] === c.id}
                aria-label={c.name}
                title={c.name}
                onClick={() =>
                  setParts((prev) =>
                    prev.map((id, i) => (i === active ? c.id : id)),
                  )
                }
                className={cn(
                  'rounded-md p-1 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                  parts[active] === c.id && 'bg-primary/15 ring-2 ring-primary',
                )}
              >
                <img
                  src={framePartImageUrl(region, frame.id, active + 1, c.id)}
                  alt=''
                  loading='lazy'
                  decoding='async'
                  draggable={false}
                  className={cn(
                    'w-full object-contain',
                    wide ? 'h-auto' : 'h-28',
                  )}
                />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className='flex justify-end'>
        <Button disabled={loaded !== url} onClick={() => onPick(parts)}>
          Use
        </Button>
      </div>
    </div>
  )
}
