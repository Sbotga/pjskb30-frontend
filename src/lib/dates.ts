import type { DateFormat } from '@/stores/image-options'

const pad = (value: number): string => String(value).padStart(2, '0')

export function formatDate(date: Date, format: DateFormat): string {
  const y = date.getFullYear()
  const m = date.getMonth() + 1
  const d = date.getDate()
  switch (format) {
    case 'mdy':
      return `${m}/${d}/${y}`
    case 'dmy':
      return `${d}/${m}/${y}`
    case 'ymd':
      return `${y}-${pad(m)}-${pad(d)}`
    case 'ymd-slash':
      return `${y}/${pad(m)}/${pad(d)}`
    case 'long-mdy':
      return date.toLocaleDateString('en-US', { dateStyle: 'long' })
    case 'long-dmy':
      return date.toLocaleDateString('en-GB', { dateStyle: 'long' })
    case 'japanese':
      return `${y}年${m}月${d}日`
  }
}
