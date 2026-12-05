import type { Chart, Difficulty } from '@/lib/api'
import type { TitleLanguage } from '@/stores/settings'

export const DIFFICULTY_SHORT: Record<Difficulty, string> = {
  hard: 'HRD',
  expert: 'EX',
  master: 'MAS',
  append: 'APD',
}

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  hard: 'Hard',
  expert: 'Expert',
  master: 'Master',
  append: 'Append',
}

export const DIFFICULTY_COLORS: Record<Difficulty, readonly [string, string]> =
  {
    hard: ['#ffaa00', '#ffaa00'],
    expert: ['#ee4566', '#ee4566'],
    master: ['#bb33ee', '#bb33ee'],
    append: ['#ad8cff', '#ff8fd1'],
  }

export const AP_COLORS = ['#ff8eff', '#00e3c7'] as const
export const FC_COLOR = '#fe83fe'

export const chartTitle = (chart: Chart, language: TitleLanguage): string =>
  language === 'original' ? chart.title_original : chart.title

const isPlus = ({ constant, level }: Chart): boolean =>
  Math.round(constant * 10) > level * 10 + 5

export const levelLabel = (chart: Chart, short = false): string => {
  const name = (short ? DIFFICULTY_SHORT : DIFFICULTY_LABEL)[chart.difficulty]
  return `${name} ${chart.level}${isPlus(chart) ? '+' : ''}`
}

export const gradientCss = ([from, to]: readonly [string, string]): string =>
  `linear-gradient(135deg, ${from}, ${to})`
