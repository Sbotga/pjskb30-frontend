export type Difficulty = 'hard' | 'expert' | 'master' | 'append'

export interface Chart {
  id: string
  song_id: number
  difficulty: Difficulty
  title: string
  title_original: string
  constant: number
  level: number
  is_plus: boolean
  note_count: number
  jacket_url: string | null
  servers: Region[]
}

export interface ChartList {
  updated_at: number
  charts: Chart[]
}

const API_URL = import.meta.env.VITE_API_URL ?? ''
const SBUGA_API_URL =
  import.meta.env.VITE_SBUGA_API_URL ?? 'https://api.sbuga.com'

export async function fetchCharts(): Promise<ChartList> {
  const res = await fetch(`${API_URL}/api/charts`)
  if (!res.ok) throw new Error(`Couldn't load charts (${res.status})`)
  return res.json()
}

export type UnratedChart = Omit<Chart, 'constant'>

export interface UnratedChartList {
  updated_at: number
  charts: UnratedChart[]
}

export async function fetchUnratedCharts(): Promise<UnratedChartList> {
  const res = await fetch(`${API_URL}/api/charts/unrated`)
  if (!res.ok) throw new Error(`Couldn't load charts (${res.status})`)
  return res.json()
}

export type Region = 'en' | 'jp' | 'cn' | 'tw' | 'kr'

export type StampCategory = 'character' | 'other' | 'text'

export interface Stamp {
  id: number
  name: string
  url: string
  category: StampCategory
  characters: number[]
}

export interface Character {
  id: number
  name: string
  unit: string
}

export interface StampList {
  updated_at: number
  region: Region
  stamps: Stamp[]
  characters: Character[]
}

export async function fetchStamps(region: Region): Promise<StampList> {
  const res = await fetch(`${API_URL}/api/stamps?region=${region}`)
  if (res.status === 503) throw new Error("Stamps aren't available yet")
  if (!res.ok) throw new Error(`Couldn't load stamps (${res.status})`)
  return res.json()
}

export async function searchMusics(
  query: string,
  signal?: AbortSignal,
): Promise<number[]> {
  const res = await fetch(`${SBUGA_API_URL}/api/pjsk_data/musics/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
    signal,
  })
  if (!res.ok) throw new Error(`Search failed (${res.status})`)
  const data: { ids: number[] } = await res.json()
  return data.ids
}

export interface Decal {
  id: number
  name: string
  url: string
  unit: string
}

export interface Unit {
  id: string
  name: string
}

export interface DecalList {
  updated_at: number
  region: Region
  decals: Decal[]
  units: Unit[]
}

export async function fetchDecals(): Promise<DecalList> {
  const res = await fetch(`${API_URL}/api/decals?region=en`)
  if (res.status === 503) throw new Error("Decals aren't available yet")
  if (!res.ok) throw new Error(`Couldn't load decals (${res.status})`)
  return res.json()
}

export type HonorKind =
  | 'event'
  | 'rank_match'
  | 'achievement'
  | 'character'
  | 'birthday'
  | 'bonds'

export interface Honor {
  key: string
  name: string
  group: string
  kind: HonorKind
  levels: number
  min_count: number | null
  max_count: number | null
}

export interface HonorList {
  updated_at: number
  region: Region
  honors: Honor[]
}

export async function fetchHonors(region: Region): Promise<HonorList> {
  const res = await fetch(`${API_URL}/api/honors?region=${region}`)
  if (res.status === 503) throw new Error("Honors aren't available yet")
  if (!res.ok) throw new Error(`Couldn't load honors (${res.status})`)
  return res.json()
}

export type HonorSlot = 'main' | 'sub'

export const jacketUrl = (songId: number, size: number): string =>
  `${API_URL}/api/jackets/${songId}/${size}.webp`

export const honorImageUrl = (
  region: Region,
  key: string,
  level: number,
  slot: HonorSlot = 'main',
  badgeLevel?: number,
): string =>
  `${API_URL}/api/honors/${key}/image?region=${region}&level=${level}${slot === 'sub' ? '&slot=sub' : ''}${badgeLevel != null ? `&badge_level=${badgeLevel}` : ''}`

export type CardRarity =
  | 'rarity_1'
  | 'rarity_2'
  | 'rarity_3'
  | 'rarity_4'
  | 'rarity_birthday'

export interface ProfileCard {
  id: number
  character_id: number
  name: string
  rarity: CardRarity
  attr: string
  trainable: boolean
  max_level: number
  thumbnail: string
  trained_thumbnail: string | null
}

export interface FrameParts {
  characters: number[]
  default: number[]
}

export interface ProfileFrame {
  id: number
  name: string
  description: string
  group_id: number
  group: string
  character_id: number | null
  parts: FrameParts | null
}

export interface ProfileCatalog {
  updated_at: number
  region: Region
  cards: ProfileCard[]
  characters: Character[]
  frames: ProfileFrame[]
}

export async function fetchProfileCatalog(
  region: Region,
): Promise<ProfileCatalog> {
  const res = await fetch(`${API_URL}/api/profile?region=${region}`)
  if (res.status === 503) throw new Error("Cards aren't available yet")
  if (!res.ok) throw new Error(`Couldn't load cards (${res.status})`)
  return res.json()
}

export interface HonorPick {
  key: string
  level: number
  // live-master ("Show Master") honors only: the claimed level (stars + tier) when it is
  // unsynced from the clear count. Omitted/undefined means the level follows the count.
  badgeLevel?: number
}

export interface ProfileRequest {
  region: Region
  card: number
  trained: boolean
  level: number
  masterRank: number
  name: string
  honors: readonly (HonorPick | null)[]
  frame: number | null
  frameParts: readonly number[] | null
}

export interface GameProfile {
  region: Region
  card: number | null
  trained: boolean
  level: number
  master_rank: number
  name: string
  honors: (HonorPick | null)[]
}

// ids go past MAX_SAFE_INTEGER so they stay strings
export async function fetchGameProfile(
  region: Region,
  gameId: string,
  signal: AbortSignal,
): Promise<GameProfile | null> {
  const res = await fetch(
    `${API_URL}/api/profile/game/${gameId}?region=${region}`,
    { signal },
  )
  return res.ok ? res.json().catch(() => null) : null
}

const HONOR_PARAMS = ['main', 'sub1', 'sub2'] as const

export function profileImageUrl(profile: ProfileRequest): string {
  const params = new URLSearchParams({
    region: profile.region,
    card: String(profile.card),
    trained: String(profile.trained),
    level: String(profile.level),
    master_rank: String(profile.masterRank),
  })
  if (profile.name) params.set('name', profile.name)
  HONOR_PARAMS.forEach((param, i) => {
    const honor = profile.honors[i]
    if (honor)
      params.set(
        param,
        honor.badgeLevel != null
          ? `${honor.key}:${honor.level}:${honor.badgeLevel}`
          : `${honor.key}:${honor.level}`,
      )
  })
  if (profile.frame !== null) params.set('frame', String(profile.frame))
  if (profile.frameParts) params.set('parts', profile.frameParts.join(','))
  return `${API_URL}/api/profile/image?${params}`
}

export function frameImageUrl(
  region: Region,
  frame: number,
  parts: readonly number[] | null,
): string {
  const params = new URLSearchParams({ region })
  if (parts) params.set('parts', parts.join(','))
  return `${API_URL}/api/profile/frames/${frame}/image?${params}`
}

export function framePartImageUrl(
  region: Region,
  frame: number,
  part: number,
  character: number,
  layer = false,
): string {
  const params = new URLSearchParams({ region, character: String(character) })
  if (layer) params.set('layer', 'true')
  return `${API_URL}/api/profile/frames/${frame}/parts/${part}/image?${params}`
}

export interface FramePartLayout {
  width: number
  height: number
  boxes: [number, number, number, number][]
}

export async function fetchFramePartLayout(
  region: Region,
  frame: number,
): Promise<FramePartLayout> {
  const res = await fetch(
    `${API_URL}/api/profile/frames/${frame}/parts?region=${region}`,
  )
  if (!res.ok) throw new Error(`Couldn't load the frame parts (${res.status})`)
  return res.json()
}
