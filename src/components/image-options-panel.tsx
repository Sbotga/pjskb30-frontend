import { ChevronDown } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import {
  type BackgroundDialogStart,
  BackgroundImageDialog,
} from '@/components/background-image-dialog'
import { type Choice, ChoiceGroup } from '@/components/choice-group'
import { FilterField } from '@/components/list-toolbar'
import { LabelledSwitch, Nested, SliderField } from '@/components/option-fields'
import { ProfileSettings } from '@/components/profile-settings'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useBackgroundImage } from '@/hooks/use-background-image'
import { cropArea, type ImageSize, toCropRect } from '@/lib/backgrounds'
import { formatDate } from '@/lib/dates'
import { htmlLang } from '@/lib/fonts'
import { deleteUpload } from '@/lib/uploads'
import { cn } from '@/lib/utils'
import {
  type AnimationEffects,
  type BackgroundKind,
  type BadgeStyle,
  type BadgeText,
  type BestCount,
  type CardStyle,
  type CropRect,
  DATE_FORMATS,
  type DateFormat,
  type DifficultyText,
  GAME_TITLES,
  type GameTitle,
  hasOrientation,
  type ImageOrientation,
  type ImageTheme,
  resolveGrid,
  useImageOptions,
} from '@/stores/image-options'
import { type ImageSection, useSettings } from '@/stores/settings'

const COUNTS: readonly Choice<BestCount>[] = ([10, 30, 50] as const).map(
  (value) => ({ value, label: `Best ${value}` }),
)
const CARD_STYLES: readonly Choice<CardStyle>[] = [
  { value: 'detailed', label: 'Detailed' },
  { value: 'compact', label: 'Compact' },
]
const THEMES: readonly Choice<ImageTheme>[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
]
const BACKGROUNDS: readonly Choice<BackgroundKind>[] = [
  { value: 'theme', label: 'Theme' },
  { value: 'solid', label: 'Solid' },
  { value: 'gradient', label: 'Gradient' },
  { value: 'image', label: 'Image' },
]
const DIFFICULTY_TEXTS: readonly Choice<DifficultyText>[] = [
  { value: 'short', label: 'Short' },
  { value: 'full', label: 'Full' },
]
const BADGE_STYLES: readonly Choice<BadgeStyle>[] = [
  { value: 'icon', label: 'Game icon' },
  { value: 'tag', label: 'Colored tag' },
]
const BADGE_TEXTS: readonly Choice<BadgeText>[] = [
  { value: 'show', label: 'Show' },
  { value: 'hide', label: 'Hide' },
]
const GAME_TITLE_KEYS = Object.keys(GAME_TITLES) as GameTitle[]
const DATE_FORMAT_KEYS = Object.keys(DATE_FORMATS) as DateFormat[]
const EFFECTS: readonly { key: keyof AnimationEffects; label: string }[] = [
  { key: 'badgeGlint', label: 'AP badge glint' },
  { key: 'borderFlow', label: 'AP border flow' },
  { key: 'twinkle', label: 'AP icon twinkles' },
  { key: 'apGlow', label: 'AP glow' },
  { key: 'ratingShimmer', label: 'Rating shimmer' },
]

export function ImageOptionsPanel({
  imageSize,
}: {
  imageSize: ImageSize | null
}) {
  const options = useImageOptions()
  const { count, show } = options
  const grid = resolveGrid(options)
  const today = new Date()
  const orientations: readonly Choice<ImageOrientation>[] = [
    { value: 'vertical', label: 'Vertical' },
    {
      value: 'horizontal',
      label: 'Horizontal',
      disabled: !hasOrientation(options, 'horizontal'),
    },
  ]
  const grids: readonly Choice<number>[] = grid.choices.map((columns) => ({
    value: columns,
    label: `${columns} × ${count / columns}`,
  }))

  return (
    <div>
      <Section id='layout' title='Layout'>
        <ChoiceGroup
          label='Size'
          value={count}
          choices={COUNTS}
          onChange={(next) => options.update({ count: next })}
        />
        <ChoiceGroup
          label='Orientation'
          value={grid.orientation}
          choices={orientations}
          onChange={(orientation) => options.update({ orientation })}
        />
        <div className='grid gap-3'>
          <ChoiceGroup
            label='Card style'
            value={options.cardStyle}
            choices={CARD_STYLES}
            onChange={(cardStyle) => options.update({ cardStyle })}
          />
          <Nested>
            <ChoiceGroup
              label='Grid'
              disabled={grid.choices.length < 2}
              value={grid.columns}
              choices={grids}
              onChange={(columns) => options.setGrid(grid.key, columns)}
            />
          </Nested>
        </div>
      </Section>
      <Section id='style' title='Style'>
        <ChoiceGroup
          label='Theme'
          description='Changes text and card background colors.'
          value={options.theme}
          choices={THEMES}
          onChange={(theme) => options.update({ theme })}
        />
        <BackgroundSettings imageSize={imageSize} />
        <FilterField label='Game title'>
          <Select
            value={options.gameTitle}
            onValueChange={(value) => {
              const key = GAME_TITLE_KEYS.find((k) => k === value)
              if (key) options.update({ gameTitle: key })
            }}
          >
            <SelectTrigger className='w-full' aria-label='Game title'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GAME_TITLE_KEYS.map((key) => (
                <SelectItem
                  key={key}
                  value={key}
                  lang={htmlLang(GAME_TITLES[key])}
                >
                  {GAME_TITLES[key]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>
      </Section>
      <Section id='show' title='Details'>
        <div className='grid gap-2'>
          <LabelledSwitch
            label='Rank numbers'
            checked={show.rank}
            onChange={(shown) => options.setShown('rank', shown)}
          />
          <Nested>
            <LabelledSwitch
              label='Colored #1-3'
              disabled={!show.rank}
              checked={options.medalRanks}
              onChange={(medalRanks) => options.update({ medalRanks })}
            />
          </Nested>
          <LabelledSwitch
            label='AP / FC badges'
            checked={show.clearBadge}
            onChange={(shown) => options.setShown('clearBadge', shown)}
          />
          <Nested>
            <ChoiceGroup
              label='Style'
              disabled={!show.clearBadge}
              value={options.badgeStyle}
              choices={BADGE_STYLES}
              onChange={(badgeStyle) => options.update({ badgeStyle })}
            />
            <ChoiceGroup
              label='Text'
              disabled={!show.clearBadge}
              value={options.badgeText}
              choices={BADGE_TEXTS}
              onChange={(badgeText) => options.update({ badgeText })}
            />
          </Nested>
          <LabelledSwitch
            label='Difficulty and level'
            checked={show.difficulty}
            onChange={(shown) => options.setShown('difficulty', shown)}
          />
          <Nested>
            <ChoiceGroup
              label='Difficulties'
              description="Short looks like 'APD' or 'HRD', while Full looks like 'Append' or 'Hard'."
              disabled={!show.difficulty}
              value={options.difficultyText}
              choices={DIFFICULTY_TEXTS}
              onChange={(difficultyText) => options.update({ difficultyText })}
            />
          </Nested>
          <LabelledSwitch
            label='AP Constant shown for FCs'
            checked={show.baseConstant}
            onChange={(shown) => options.setShown('baseConstant', shown)}
          />
        </div>
        <FilterField label='Date format'>
          <Select
            value={options.dateFormat}
            onValueChange={(value) => {
              const key = DATE_FORMAT_KEYS.find((k) => k === value)
              if (key) options.update({ dateFormat: key })
            }}
          >
            <SelectTrigger className='w-full' aria-label='Date format'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DATE_FORMAT_KEYS.map((key) => (
                <SelectItem key={key} value={key}>
                  <span>{DATE_FORMATS[key]}</span>
                  <span className='text-muted-foreground'>
                    {formatDate(today, key)}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>
      </Section>
      <Section id='animation' title='Animation'>
        <div className='grid gap-2'>
          <LabelledSwitch
            label='Animated'
            checked={options.animated}
            onChange={(animated) => options.update({ animated })}
          />
          <Nested>
            {EFFECTS.map(({ key, label }) => (
              <LabelledSwitch
                key={key}
                label={label}
                disabled={!options.animated}
                checked={options.effects[key]}
                onChange={(on) => options.setEffect(key, on)}
              />
            ))}
          </Nested>
        </div>
      </Section>
      <Section id='profile' title='Profile'>
        <ProfileSettings />
      </Section>
      <div className='p-4'>
        <Button
          variant='ghost'
          size='sm'
          className='w-full'
          onClick={options.reset}
        >
          Reset image settings
        </Button>
      </div>
    </div>
  )
}

function BackgroundSettings({ imageSize }: { imageSize: ImageSize | null }) {
  const background = useImageOptions((s) => s.background)
  const setBackground = useImageOptions((s) => s.setBackground)
  const preview = useBackgroundImage(background.image)
  const [dialog, setDialog] = useState<{
    start: BackgroundDialogStart
    session: number
  } | null>(null)
  const [open, setOpen] = useState(false)
  const { kind } = background
  const aspect = imageSize ? imageSize.width / imageSize.height : 16 / 9

  const openDialog = (start: BackgroundDialogStart) => {
    setDialog((prev) => ({ start, session: (prev?.session ?? 0) + 1 }))
    setOpen(true)
  }
  const removeImage = () => {
    if (background.image?.type === 'upload') deleteUpload(background.image.key)
    setBackground({ image: null, crop: null })
  }

  return (
    <div className='grid gap-3'>
      <ChoiceGroup
        label='Background'
        columns={2}
        value={kind}
        choices={BACKGROUNDS}
        onChange={(next) => setBackground({ kind: next })}
      />
      <Nested>
        <ColorField
          label='Color'
          disabled={kind !== 'solid'}
          value={background.color}
          onChange={(color) => setBackground({ color })}
        />
        <div className='grid grid-cols-2 gap-2'>
          <ColorField
            label='From'
            disabled={kind !== 'gradient'}
            value={background.from}
            onChange={(from) => setBackground({ from })}
          />
          <ColorField
            label='To'
            disabled={kind !== 'gradient'}
            value={background.to}
            onChange={(to) => setBackground({ to })}
          />
        </div>
        <SliderField
          label='Angle'
          disabled={kind !== 'gradient'}
          value={background.angle}
          min={0}
          max={360}
          step={5}
          format={(value) => `${value}°`}
          onChange={(angle) => setBackground({ angle })}
        />
        <FilterField label='Image'>
          <div className='flex flex-wrap items-center gap-2'>
            {preview && (
              <CropThumbnail
                image={preview}
                crop={background.crop}
                aspect={aspect}
                dimmed={kind !== 'image'}
              />
            )}
            <Button
              variant='outline'
              size='sm'
              disabled={kind !== 'image'}
              onClick={() => openDialog('pick')}
            >
              Select
            </Button>
            {preview && (
              <Button
                variant='outline'
                size='sm'
                disabled={kind !== 'image'}
                onClick={() => openDialog('crop')}
              >
                Crop
              </Button>
            )}
            {background.image && (
              <Button
                variant='ghost'
                size='sm'
                disabled={kind !== 'image'}
                onClick={removeImage}
              >
                Remove
              </Button>
            )}
          </div>
        </FilterField>
        <SliderField
          label='Dim'
          disabled={kind !== 'image'}
          value={Math.round(background.dim * 100)}
          min={0}
          max={90}
          step={5}
          format={(value) => `${value}%`}
          onChange={(dim) => setBackground({ dim: dim / 100 })}
        />
      </Nested>
      {dialog && (
        <BackgroundImageDialog
          key={dialog.session}
          open={open}
          onOpenChange={setOpen}
          start={dialog.start}
          currentImage={preview}
          imageSize={imageSize}
        />
      )}
    </div>
  )
}

const THUMB_HEIGHT = 36

function CropThumbnail({
  image,
  crop,
  aspect,
  dimmed,
}: {
  image: HTMLImageElement
  crop: CropRect | null
  aspect: number
  dimmed: boolean
}) {
  const area = toCropRect(
    cropArea(crop, image.naturalWidth, image.naturalHeight, aspect),
    image.naturalWidth,
    image.naturalHeight,
  )
  const offset = (start: number, size: number) =>
    size >= 1 ? '0%' : `${(start / (1 - size)) * 100}%`
  return (
    <div
      role='img'
      aria-label='Background crop'
      className={cn('shrink-0 rounded-md border', dimmed && 'opacity-50')}
      style={{
        height: THUMB_HEIGHT,
        width: Math.min(THUMB_HEIGHT * aspect, 96),
        backgroundImage: `url(${image.src})`,
        backgroundSize: `${100 / area.w}% ${100 / area.h}%`,
        backgroundPosition: `${offset(area.x, area.w)} ${offset(area.y, area.h)}`,
      }}
    />
  )
}

interface ColorFieldProps {
  label: string
  value: string
  disabled: boolean
  onChange: (value: string) => void
}

function ColorField({ label, value, disabled, onChange }: ColorFieldProps) {
  const id = useId()
  return (
    <div className='flex items-center justify-between gap-2'>
      <label
        htmlFor={id}
        className={cn('text-sm', disabled && 'text-muted-foreground')}
      >
        {label}
      </label>
      <input
        id={id}
        type='color'
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className='h-7 w-12 cursor-pointer rounded-md border bg-transparent p-0.5 disabled:cursor-not-allowed disabled:opacity-50'
      />
    </div>
  )
}

interface SectionProps {
  id: ImageSection
  title: string
  children: ReactNode
}

function Section({ id, title, children }: SectionProps) {
  const collapsed = useSettings((s) => s.collapsed[id] ?? true)
  const setCollapsed = useSettings((s) => s.setCollapsed)
  return (
    <Collapsible
      open={!collapsed}
      onOpenChange={(open) => setCollapsed(id, !open)}
      className='border-b'
    >
      <CollapsibleTrigger className='group flex w-full items-center justify-between px-4 py-3 text-sm font-semibold hover:bg-muted/50 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden'>
        {title}
        <ChevronDown className='size-4 text-muted-foreground transition-transform group-data-[state=closed]:-rotate-90' />
      </CollapsibleTrigger>
      <CollapsibleContent className='grid gap-4 px-4 pt-2 pb-5'>
        {children}
      </CollapsibleContent>
    </Collapsible>
  )
}
