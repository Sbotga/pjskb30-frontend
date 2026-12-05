import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { HonorPick, Region } from '@/lib/api'
import { deleteUpload } from '@/lib/uploads'

export type BestCount = 10 | 30 | 50
export type ImageOrientation = 'vertical' | 'horizontal'
export type CardStyle = 'detailed' | 'compact'
export type ImageTheme = 'dark' | 'light'
export type BackgroundKind = 'theme' | 'solid' | 'gradient' | 'image'
export type DifficultyText = 'short' | 'full'
export type BadgeStyle = 'icon' | 'tag'
export type BadgeText = 'show' | 'hide'
export type ExportFormat = 'png' | 'webp' | 'jpg'
export type ExportQuality = 'low' | 'medium' | 'high'
export type DateFormat =
  | 'mdy'
  | 'dmy'
  | 'ymd'
  | 'ymd-slash'
  | 'long-mdy'
  | 'long-dmy'
  | 'japanese'
export type ProfileSide = 'none' | 'left' | 'right'
export type GridKey = `${BestCount}-${CardStyle}-${ImageOrientation}`
export type GameTitle =
  | 'project-sekai'
  | 'colorful-stage'
  | 'colorfulstage'
  | 'puroseka'
  | 'japanese'
  | 'sekai-keikaku'
  | 'traditional-chinese'
  | 'simplified-chinese'
  | 'puroseka-korean'
  | 'korean'

export const DATE_FORMATS: Record<DateFormat, string> = {
  mdy: 'Month/Day/Year',
  dmy: 'Day/Month/Year',
  ymd: 'Year-Month-Day',
  'ymd-slash': 'Year/Month/Day',
  'long-mdy': 'Month Day, Year',
  'long-dmy': 'Day Month Year',
  japanese: 'Japanese',
}

export const GAME_TITLES: Record<GameTitle, string> = {
  'project-sekai': 'PROJECT SEKAI',
  'colorful-stage': 'HATSUNE MIKU: COLORFUL STAGE!',
  colorfulstage: 'ColorfulStage',
  puroseka: 'プロセカ',
  japanese: 'プロジェクトセカイ カラフルステージ！ feat. 初音ミク',
  'sekai-keikaku': '世界計畫',
  'traditional-chinese': '世界計畫繽紛舞台！ feat.初音未來',
  'simplified-chinese': '初音未来：缤纷舞台',
  'puroseka-korean': '프로세카',
  korean: '프로젝트 세카이 컬러풀 스테이지! feat. 하츠네 미쿠',
}

export interface ImageVisibility {
  rank: boolean
  clearBadge: boolean
  difficulty: boolean
  baseConstant: boolean
}

export type BackgroundSource =
  | { type: 'preset'; id: string }
  | { type: 'upload'; key: string }

export interface CropRect {
  x: number
  y: number
  w: number
  h: number
}

export interface BackgroundOptions {
  kind: BackgroundKind
  color: string
  from: string
  to: string
  angle: number
  image: BackgroundSource | null
  crop: CropRect | null
  dim: number
}

export interface AnimationEffects {
  badgeGlint: boolean
  ratingShimmer: boolean
  borderFlow: boolean
  twinkle: boolean
  apGlow: boolean
}

export interface ProfileOptions {
  side: ProfileSide
  region: Region
  card: number | null
  trained: boolean
  level: number
  masterRank: number
  name: string
  honors: readonly [HonorPick | null, HonorPick | null, HonorPick | null]
  frame: number | null
  frameParts: readonly number[] | null
  comment: string
}

export const PROFILE_NAME_LENGTH = 20
export const PROFILE_COMMENT_LENGTH = 200
export const MASTER_RANKS = 5

export interface ImageOptions {
  count: BestCount
  orientation: ImageOrientation
  grids: Partial<Record<GridKey, number>>
  cardStyle: CardStyle
  theme: ImageTheme
  background: BackgroundOptions
  difficultyText: DifficultyText
  badgeStyle: BadgeStyle
  badgeText: BadgeText
  gameTitle: GameTitle
  dateFormat: DateFormat
  medalRanks: boolean
  format: ExportFormat
  quality: ExportQuality
  animated: boolean
  effects: AnimationEffects
  show: ImageVisibility
  profile: ProfileOptions
}

const GRIDS: Record<
  BestCount,
  Record<CardStyle, Record<ImageOrientation, readonly number[]>>
> = {
  10: {
    detailed: { vertical: [2], horizontal: [] },
    compact: { vertical: [2], horizontal: [5] },
  },
  30: {
    detailed: { vertical: [3], horizontal: [5] },
    compact: { vertical: [3], horizontal: [6, 5] },
  },
  50: {
    detailed: { vertical: [5], horizontal: [] },
    compact: { vertical: [5], horizontal: [10] },
  },
}

export interface ResolvedGrid {
  key: GridKey
  orientation: ImageOrientation
  choices: readonly number[]
  columns: number
}

export const hasOrientation = (
  { count, cardStyle }: Pick<ImageOptions, 'count' | 'cardStyle'>,
  orientation: ImageOrientation,
): boolean => GRIDS[count][cardStyle][orientation].length > 0

export function resolveGrid(
  options: Pick<ImageOptions, 'count' | 'cardStyle' | 'orientation' | 'grids'>,
): ResolvedGrid {
  const { count, cardStyle } = options
  const orientation = hasOrientation(options, options.orientation)
    ? options.orientation
    : 'vertical'
  const key: GridKey = `${count}-${cardStyle}-${orientation}`
  const choices = GRIDS[count][cardStyle][orientation]
  const saved = options.grids[key]
  const columns =
    saved !== undefined && choices.includes(saved) ? saved : choices[0]
  return { key, orientation, choices, columns }
}

const DEFAULTS: ImageOptions = {
  count: 30,
  orientation: 'vertical',
  grids: {},
  cardStyle: 'detailed',
  theme: 'dark',
  background: {
    kind: 'theme',
    color: '#1f1a2e',
    from: '#0c2f36',
    to: '#3a1340',
    angle: 135,
    image: null,
    crop: null,
    dim: 0.3,
  },
  difficultyText: 'short',
  badgeStyle: 'icon',
  badgeText: 'show',
  gameTitle: 'project-sekai',
  dateFormat: 'mdy',
  medalRanks: true,
  format: 'png',
  quality: 'medium',
  animated: false,
  effects: {
    badgeGlint: true,
    ratingShimmer: true,
    borderFlow: true,
    twinkle: true,
    apGlow: true,
  },
  show: {
    rank: true,
    clearBadge: true,
    difficulty: true,
    baseConstant: true,
  },
  profile: {
    side: 'none',
    region: 'en',
    card: null,
    trained: true,
    level: 1,
    masterRank: 0,
    name: '',
    honors: [null, null, null],
    frame: null,
    frameParts: null,
    comment: '',
  },
}

interface ImageOptionsState extends ImageOptions {
  update: (
    patch: Partial<
      Omit<ImageOptions, 'show' | 'effects' | 'background' | 'profile'>
    >,
  ) => void
  setProfile: (patch: Partial<ProfileOptions>) => void
  setBackground: (patch: Partial<BackgroundOptions>) => void
  setShown: (key: keyof ImageVisibility, shown: boolean) => void
  setEffect: (key: keyof AnimationEffects, on: boolean) => void
  setGrid: (key: GridKey, columns: number) => void
  reset: () => void
}

export const useImageOptions = create<ImageOptionsState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      update: (patch) => set(patch),
      setShown: (key, shown) =>
        set(({ show }) => ({ show: { ...show, [key]: shown } })),
      setEffect: (key, on) =>
        set(({ effects }) => ({ effects: { ...effects, [key]: on } })),
      setGrid: (key, columns) =>
        set(({ grids }) => ({ grids: { ...grids, [key]: columns } })),
      setBackground: (patch) =>
        set(({ background }) => ({ background: { ...background, ...patch } })),
      setProfile: (patch) =>
        set(({ profile }) => ({ profile: { ...profile, ...patch } })),
      reset: () =>
        set(({ background }) => {
          if (background.image?.type === 'upload') {
            deleteUpload(background.image.key)
          }
          return DEFAULTS
        }),
    }),
    {
      name: 'pjskb30:image',
      partialize: ({
        update,
        setShown,
        setEffect,
        setGrid,
        setBackground,
        setProfile,
        reset,
        ...options
      }) => options,
      merge: (persisted, current) => {
        const saved = persisted as Partial<ImageOptions> | undefined
        return {
          ...current,
          ...saved,
          profile: { ...current.profile, ...saved?.profile },
        }
      },
    },
  ),
)
