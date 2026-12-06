import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { useState } from 'react'
import { CardPickerDialog } from '@/components/card-picker-dialog'
import { type Choice, ChoiceGroup } from '@/components/choice-group'
import { FramePickerDialog } from '@/components/frame-picker-dialog'
import { GameProfileDialog } from '@/components/game-profile-dialog'
import { HonorPicker } from '@/components/honor-picker'
import { FilterField } from '@/components/list-toolbar'
import { LabelledSwitch, Nested, SliderField } from '@/components/option-fields'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { COMMENT_MAX_LINES, commentLineCount } from '@/draw/b30'
import { useProfileCatalog } from '@/hooks/use-profile-catalog'
import {
  fetchHonors,
  frameImageUrl,
  type GameProfile,
  type HonorPick,
  type HonorSlot,
  honorImageUrl,
  type ProfileCard,
  type Region,
} from '@/lib/api'
import { frameParts, profileLevel } from '@/lib/profile'
import { cn } from '@/lib/utils'
import {
  MASTER_RANKS,
  PROFILE_COMMENT_LENGTH,
  PROFILE_NAME_LENGTH,
  type ProfileOptions,
  type ProfileSide,
  useImageOptions,
} from '@/stores/image-options'

const SIDES: readonly Choice<ProfileSide>[] = [
  { value: 'none', label: 'None' },
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
]
const SERVERS: readonly Choice<Region>[] = [
  { value: 'en', label: 'EN' },
  { value: 'jp', label: 'JP' },
]
const SLOTS: readonly { label: string; slot: HonorSlot }[] = [
  { label: 'Main honor', slot: 'main' },
  { label: 'Sub honor 1', slot: 'sub' },
  { label: 'Sub honor 2', slot: 'sub' },
]

function fitComment(text: string): string {
  let chars = Array.from(text).slice(0, PROFILE_COMMENT_LENGTH)
  while (chars.length && commentLineCount(chars.join('')) > COMMENT_MAX_LINES) {
    chars = chars.slice(0, -1)
  }
  return chars.join('')
}

export function ProfileSettings({
  standalone = false,
}: {
  standalone?: boolean
}) {
  const profile = useImageOptions((s) => s.profile)
  const setProfile = useImageOptions((s) => s.setProfile)
  const off = !standalone && profile.side === 'none'
  const { data, error } = useProfileCatalog(profile.region, !off)
  const card = data?.cards.find((c) => c.id === profile.card) ?? null
  const trained = profile.trained && (card?.trainable ?? false)
  const frame = data?.frames.find((f) => f.id === profile.frame) ?? null
  const [pickingCard, setPickingCard] = useState(false)
  const [pickingFrame, setPickingFrame] = useState(false)
  const [pickingHonor, setPickingHonor] = useState<number | null>(null)
  const [loadingGame, setLoadingGame] = useState(false)

  const pickCard = (next: ProfileCard) =>
    setProfile({
      card: next.id,
      trained: next.trainable,
      level: next.max_level,
    })

  const loadGameProfile = (game: GameProfile) =>
    setProfile({
      card: game.card,
      trained: game.trained,
      level: game.level,
      masterRank: game.master_rank,
      name: game.name,
      honors: [
        game.honors[0] ?? null,
        game.honors[1] ?? null,
        game.honors[2] ?? null,
      ],
    })

  const setHonor = (index: number, pick: HonorPick | null) => {
    const honors: [HonorPick | null, HonorPick | null, HonorPick | null] = [
      ...profile.honors,
    ]
    honors[index] = pick
    setProfile({ honors })
  }

  const cardNote = error
    ? error.message
    : profile.card !== null && data && !card
      ? `That card isn't on the ${profile.region.toUpperCase()} server.`
      : undefined
  const picking = pickingHonor === null ? null : SLOTS[pickingHonor]
  const commentLength = Array.from(profile.comment).length
  const commentLines = commentLineCount(profile.comment)

  const fields = (
    <>
      <ChoiceGroup
        label='Server'
        disabled={off}
        value={profile.region}
        choices={SERVERS}
        onChange={(region) => setProfile({ region })}
      />
      <Nested>
        <Button
          variant='outline'
          size='sm'
          disabled={off}
          onClick={() => setLoadingGame(true)}
          className='justify-self-start'
        >
          From Game ID
        </Button>
      </Nested>
      <FilterField label='Card' description={cardNote}>
        <div className='flex items-center gap-2'>
          {card && (
            <img
              src={
                trained
                  ? (card.trained_thumbnail ?? card.thumbnail)
                  : card.thumbnail
              }
              alt=''
              className={cn(
                'size-10 rounded-md object-cover',
                off && 'opacity-50',
              )}
            />
          )}
          <span
            className={cn(
              'min-w-0 flex-1 truncate text-sm',
              (off || !card) && 'text-muted-foreground',
            )}
          >
            {card?.name ?? 'None'}
          </span>
          <Button
            variant='outline'
            size='sm'
            disabled={off}
            onClick={() => setPickingCard(true)}
          >
            Choose
          </Button>
        </div>
      </FilterField>
      <LabelledSwitch
        label='Trained'
        disabled={off || !card?.trainable}
        checked={trained}
        onChange={(on) => setProfile({ trained: on })}
      />
      <SliderField
        label='Level'
        disabled={off || !card}
        value={card ? profileLevel(card, profile.level) : 1}
        min={1}
        max={card?.max_level ?? 1}
        step={1}
        format={String}
        onChange={(level) => setProfile({ level })}
      />
      <SliderField
        label='Master rank'
        disabled={off || !card}
        value={profile.masterRank}
        min={0}
        max={MASTER_RANKS}
        step={1}
        format={String}
        onChange={(masterRank) => setProfile({ masterRank })}
      />
      <FilterField label='Name'>
        <Input
          aria-label='Player name'
          value={profile.name}
          maxLength={PROFILE_NAME_LENGTH}
          disabled={off}
          placeholder='Player name'
          onChange={(event) => setProfile({ name: event.target.value })}
        />
      </FilterField>
      <FilterField label='Honors'>
        <div className='grid gap-2'>
          {SLOTS.map(({ label, slot }, index) => (
            <HonorSlotRow
              key={label}
              label={label}
              slot={slot}
              profile={profile}
              pick={profile.honors[index]}
              disabled={off}
              onChoose={() => setPickingHonor(index)}
              onRemove={() => setHonor(index, null)}
            />
          ))}
        </div>
      </FilterField>
      <FilterField
        label='Frame'
        description={
          data && data.frames.length === 0
            ? `No player frames on the ${profile.region.toUpperCase()} server yet.`
            : undefined
        }
      >
        <div className='flex items-center gap-2'>
          {frame && (
            <img
              src={frameImageUrl(
                profile.region,
                frame.id,
                frameParts(frame, profile.frameParts),
              )}
              alt=''
              className={cn(
                'h-10 w-auto shrink-0 object-contain',
                off && 'opacity-50',
              )}
            />
          )}
          <span
            title={frame?.description}
            className={cn(
              'min-w-0 flex-1 truncate text-sm',
              (off || !frame) && 'text-muted-foreground',
            )}
          >
            {frame?.name ?? 'None'}
          </span>
          {frame && (
            <Button
              variant='ghost'
              size='icon-sm'
              aria-label='Clear frame'
              disabled={off}
              onClick={() => setProfile({ frame: null, frameParts: null })}
            >
              <X />
            </Button>
          )}
          <Button
            variant='outline'
            size='sm'
            disabled={off || !data?.frames.length}
            onClick={() => setPickingFrame(true)}
          >
            Choose
          </Button>
        </div>
      </FilterField>
      <FilterField
        label='Comment'
        description={`Shown under profile, leave empty for none. ${commentLength}/${PROFILE_COMMENT_LENGTH} characters, ${commentLines}/${COMMENT_MAX_LINES} lines.`}
      >
        <textarea
          aria-label='Comment'
          value={profile.comment}
          maxLength={PROFILE_COMMENT_LENGTH}
          disabled={off}
          rows={COMMENT_MAX_LINES}
          placeholder='Comment'
          onChange={(event) =>
            setProfile({ comment: fitComment(event.target.value) })
          }
          className='w-full min-w-0 resize-y rounded-md border border-input bg-transparent px-2.5 py-1.5 text-base shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input/30'
        />
      </FilterField>
    </>
  )

  return (
    <div className='grid gap-2'>
      {standalone ? (
        fields
      ) : (
        <>
          <ChoiceGroup
            label='Profile'
            description='Add a coop-style profile image.'
            value={profile.side}
            choices={SIDES}
            onChange={(side) => setProfile({ side })}
          />
          <Nested>{fields}</Nested>
        </>
      )}
      <GameProfileDialog
        open={loadingGame}
        onOpenChange={setLoadingGame}
        region={profile.region}
        onLoad={loadGameProfile}
      />
      <CardPickerDialog
        open={pickingCard}
        onOpenChange={setPickingCard}
        region={profile.region}
        onRegionChange={(region) => setProfile({ region })}
        selected={profile.card}
        onPick={pickCard}
      />
      <FramePickerDialog
        open={pickingFrame}
        onOpenChange={setPickingFrame}
        region={profile.region}
        onRegionChange={(region) => setProfile({ region })}
        selected={profile.frame}
        selectedParts={profile.frameParts}
        onPick={(next, parts) =>
          setProfile({ frame: next.id, frameParts: parts })
        }
      />
      <Dialog
        open={picking !== null}
        onOpenChange={(open) => {
          if (!open) setPickingHonor(null)
        }}
      >
        <DialogContent className='sm:max-w-2xl'>
          <DialogHeader>
            <DialogTitle>{picking?.label}</DialogTitle>
            <DialogDescription className='sr-only'>
              Choose an honor for your profile.
            </DialogDescription>
          </DialogHeader>
          {picking && pickingHonor !== null && (
            <HonorPicker
              region={profile.region}
              onRegionChange={(region) => setProfile({ region })}
              slot={picking.slot}
              action='Use'
              busy={false}
              onPick={({ key, level, badgeLevel }) => {
                setHonor(pickingHonor, { key, level, badgeLevel })
                setPickingHonor(null)
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

interface HonorSlotRowProps {
  label: string
  slot: HonorSlot
  profile: ProfileOptions
  pick: HonorPick | null
  disabled: boolean
  onChoose: () => void
  onRemove: () => void
}

function HonorSlotRow({
  label,
  slot,
  profile,
  pick,
  disabled,
  onChoose,
  onRemove,
}: HonorSlotRowProps) {
  const { data } = useQuery({
    queryKey: ['honors', profile.region],
    queryFn: () => fetchHonors(profile.region),
    staleTime: 5 * 60 * 1000,
    enabled: pick !== null && !disabled,
  })
  const honor = pick && data?.honors.find((h) => h.key === pick.key)
  const missing = pick !== null && data !== undefined && !honor

  return (
    <div className='grid gap-1'>
      <p
        className={cn(
          'text-xs text-muted-foreground',
          disabled && 'opacity-70',
        )}
      >
        {label}
      </p>
      {pick ? (
        <div className='flex items-center gap-2'>
          {missing ? (
            <p className='min-w-0 flex-1 truncate text-sm text-muted-foreground'>
              Not on this server
            </p>
          ) : (
            <img
              src={honorImageUrl(
                profile.region,
                pick.key,
                pick.level,
                slot,
                pick.badgeLevel,
              )}
              alt={honor ? honor.name : label}
              title={honor ? honor.name : undefined}
              className={cn(
                'h-10 w-auto max-w-full min-w-0 object-contain object-left',
                disabled && 'opacity-50',
              )}
            />
          )}
          <Button
            variant='ghost'
            size='icon-sm'
            aria-label={`Clear ${label.toLowerCase()}`}
            disabled={disabled}
            onClick={onRemove}
            className='ml-auto shrink-0'
          >
            <X />
          </Button>
        </div>
      ) : (
        <Button
          variant='outline'
          size='sm'
          disabled={disabled}
          onClick={onChoose}
          className='justify-self-start'
        >
          Choose
        </Button>
      )}
    </div>
  )
}
