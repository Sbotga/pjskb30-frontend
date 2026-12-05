import type { Chart, Difficulty, UnratedChart } from '@/lib/api'
import { DIFFICULTY_LABEL, DIFFICULTY_SHORT } from '@/lib/charts'
import type { CustomConstant, CustomConstants } from '@/stores/custom-constants'

export type SongCatalog = ReadonlyMap<string, UnratedChart>

export const songCatalog = (
  charts: readonly UnratedChart[],
  unrated: readonly UnratedChart[],
): SongCatalog =>
  new Map([...charts, ...unrated].map((chart) => [chart.id, chart]))

const DIFFICULTY_NAMES = new Map<string, Difficulty>(
  (Object.keys(DIFFICULTY_LABEL) as Difficulty[]).flatMap((difficulty) => [
    [DIFFICULTY_LABEL[difficulty].toLowerCase(), difficulty],
    [DIFFICULTY_SHORT[difficulty].toLowerCase(), difficulty],
  ]),
)

const CONSTANT = /^\d{1,2}(?:\.\d0*)?$/

export const chartId = (songId: number, difficulty: Difficulty): string =>
  `${songId}-${difficulty}`

export const parseDifficulty = (text: string): Difficulty | null =>
  DIFFICULTY_NAMES.get(text.trim().toLowerCase()) ?? null

export function parseConstant(text: string): number | null {
  const trimmed = text.trim()
  return CONSTANT.test(trimmed) ? Number(trimmed) : null
}

const override = (
  base: UnratedChart,
  constant: number,
  { name }: CustomConstant,
): Chart => ({
  ...base,
  constant,
  title: name ?? base.title,
})

export function applyCustomConstants(
  charts: readonly Chart[],
  custom: CustomConstants,
  unrated: readonly UnratedChart[] | undefined,
): readonly Chart[] {
  if (Object.keys(custom).length === 0) return charts
  const given = (unrated ?? []).flatMap((chart) => {
    const constant = custom[chart.id]?.constant
    return constant === undefined
      ? []
      : [override(chart, constant, custom[chart.id] ?? {})]
  })
  return [
    ...charts.map((chart) => {
      const entry = custom[chart.id]
      return entry
        ? override(chart, entry.constant ?? chart.constant, entry)
        : chart
    }),
    ...given,
  ]
}

export function updateCustom(
  constants: CustomConstants,
  changes: Iterable<readonly [string, CustomConstant | null]>,
  official: ReadonlyMap<string, Chart>,
): CustomConstants {
  const next = new Map(Object.entries(constants))
  for (const [id, entry] of changes) {
    const chart = official.get(id)
    const kept: CustomConstant = {}
    if (entry?.constant !== chart?.constant) kept.constant = entry?.constant
    if (entry?.name !== chart?.title) kept.name = entry?.name
    if (kept.constant === undefined && kept.name === undefined) {
      next.delete(id)
    } else {
      next.set(id, kept)
    }
  }
  return Object.fromEntries(next)
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const input = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < input.length; i++) {
    const char = input[i]
    if (quoted) {
      if (char !== '"') {
        cell += char
      } else if (input[i + 1] === '"') {
        cell += '"'
        i++
      } else {
        quoted = false
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  if (cell || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

export function csvUrl(link: string): string {
  let url: URL
  try {
    url = new URL(link.trim())
  } catch {
    return link.trim()
  }
  if (url.hostname !== 'docs.google.com') return url.href
  const published = url.pathname.match(/^\/spreadsheets\/d\/e\/([^/]+)/)
  const shared = url.pathname.match(/^\/spreadsheets\/d\/([^/]+)/)
  const target = published
    ? new URL(`${url.origin}/spreadsheets/d/e/${published[1]}/pub?output=csv`)
    : shared
      ? new URL(`${url.origin}/spreadsheets/d/${shared[1]}/export?format=csv`)
      : null
  if (!target) return url.href
  const gid =
    url.searchParams.get('gid') ??
    new URLSearchParams(url.hash.slice(1)).get('gid')
  if (gid) target.searchParams.set('gid', gid)
  return target.href
}

export async function fetchSheet(link: string): Promise<string[][] | null> {
  const res = await fetch(csvUrl(link))
  if (!res.ok || res.headers.get('content-type')?.includes('html')) return null
  return parseCsv(await res.text())
}

export const SHEET_ROLES = ['id', 'difficulty', 'constant', 'name'] as const
export type SheetRole = (typeof SHEET_ROLES)[number]
export type SheetColumns = Record<SheetRole, number | null>

const ROLE_WORDS: Record<SheetRole, readonly string[]> = {
  id: ['id'],
  difficulty: ['difficulty'],
  constant: ['constant'],
  name: ['name', 'title'],
}

const headerWords = (header: string): string[] =>
  header
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)

export function detectColumns(headers: readonly string[]): SheetColumns {
  const columns: SheetColumns = {
    id: null,
    difficulty: null,
    constant: null,
    name: null,
  }
  const used = new Set<number>()
  for (const role of SHEET_ROLES) {
    const index = headers.findIndex(
      (header, i) =>
        !used.has(i) &&
        headerWords(header).some((word) => ROLE_WORDS[role].includes(word)),
    )
    if (index >= 0) {
      columns[role] = index
      used.add(index)
    }
  }
  return columns
}

export interface SheetImport {
  entries: ReadonlyMap<string, CustomConstant>
  rows: number
  skipped: number
}

export function readSheet(
  rows: readonly (readonly string[])[],
  columns: SheetColumns,
  catalog: SongCatalog,
): SheetImport {
  const entries = new Map<string, CustomConstant>()
  let count = 0
  let valid = 0
  for (const row of rows) {
    if (row.every((cell) => !cell.trim())) continue
    count++
    const cell = (index: number | null): string =>
      index === null ? '' : (row[index] ?? '').trim()
    const songId = cell(columns.id)
    const difficulty = parseDifficulty(cell(columns.difficulty))
    const constant = parseConstant(cell(columns.constant))
    if (!/^\d+$/.test(songId) || !difficulty || constant === null) continue
    const id = chartId(Number(songId), difficulty)
    if (!catalog.has(id)) continue
    const name = cell(columns.name)
    entries.set(id, name ? { constant, name } : { constant })
    valid++
  }
  return { entries, rows: count, skipped: count - valid }
}
