import { Loader2 } from 'lucide-react'
import { type FormEvent, useId, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  detectColumns,
  fetchSheet,
  readSheet,
  SHEET_ROLES,
  type SheetColumns,
  type SheetRole,
  type SongCatalog,
} from '@/lib/custom-constants'
import { cn } from '@/lib/utils'
import {
  type CustomConstant,
  useCustomConstants,
} from '@/stores/custom-constants'

const PREVIEW_ROWS = 5
const NO_COLUMN = 'none'
const REQUIRED: readonly SheetRole[] = ['id', 'difficulty', 'constant']
const ROLE_LABELS: Record<SheetRole, string> = {
  id: 'Song ID',
  difficulty: 'Difficulty',
  constant: 'Constant',
  name: 'Name',
}
const ERRORS = {
  load: "Couldn't load that link. Make sure it's public.",
  empty: 'That sheet has no rows.',
}

const columnLabel = (header: string, index: number): string =>
  header.trim() || `Column ${index + 1}`

interface ImportConstantsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  catalog: SongCatalog | undefined
  onImport: (entries: ReadonlyMap<string, CustomConstant>) => void
}

export function ImportConstantsDialog({
  open,
  onOpenChange,
  catalog,
  onImport,
}: ImportConstantsDialogProps) {
  const savedUrl = useCustomConstants((s) => s.url)
  const setSavedUrl = useCustomConstants((s) => s.setUrl)
  const urlId = useId()
  const [url, setUrl] = useState(savedUrl)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<keyof typeof ERRORS | null>(null)
  const [sheet, setSheet] = useState<string[][] | null>(null)
  const [columns, setColumns] = useState<SheetColumns | null>(null)

  const changeOpen = (next: boolean) => {
    if (!next) {
      setSheet(null)
      setColumns(null)
      setError(null)
      setUrl(useCustomConstants.getState().url)
    }
    onOpenChange(next)
  }

  const load = async (event: FormEvent) => {
    event.preventDefault()
    if (!url.trim() || busy) return
    setBusy(true)
    setError(null)
    try {
      const rows = await fetchSheet(url)
      if (!rows) {
        setError('load')
      } else if (rows.length < 2) {
        setError('empty')
      } else {
        setSheet(rows)
        setColumns(detectColumns(rows[0] ?? []))
        setSavedUrl(url.trim())
      }
    } catch {
      setError('load')
    } finally {
      setBusy(false)
    }
  }

  const headers = sheet?.[0] ?? []
  const width = Math.max(0, ...(sheet ?? []).map((row) => row.length))
  const ready =
    columns !== null && REQUIRED.every((role) => columns[role] !== null)
  const result = useMemo(
    () =>
      sheet && columns && ready && catalog
        ? readSheet(sheet.slice(1), columns, catalog)
        : null,
    [sheet, columns, ready, catalog],
  )
  const roleOf = (index: number): SheetRole | undefined =>
    SHEET_ROLES.find((role) => columns?.[role] === index)

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>Import from CSV/Spreadsheet</DialogTitle>
          <DialogDescription>
            Paste a link to a CSV file or public Google Sheets.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={load} className='grid gap-2'>
          <label htmlFor={urlId} className='text-sm font-medium'>
            Link
          </label>
          <div className='flex gap-2'>
            <Input
              id={urlId}
              type='url'
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder='https://docs.google.com/spreadsheets/d/...'
              aria-invalid={error !== null}
              className='min-w-0 flex-1'
            />
            <Button type='submit' disabled={!url.trim() || busy}>
              {busy && <Loader2 className='animate-spin' />}
              Load
            </Button>
          </div>
          {error && (
            <p role='alert' className='text-sm text-destructive'>
              {ERRORS[error]}
            </p>
          )}
        </form>
        {sheet && columns && (
          <>
            <div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
              {SHEET_ROLES.map((role) => (
                <ColumnSelect
                  key={role}
                  role={role}
                  headers={headers}
                  width={width}
                  value={columns[role]}
                  onChange={(index) =>
                    setColumns({ ...columns, [role]: index })
                  }
                />
              ))}
            </div>
            <p className='text-sm text-muted-foreground'>
              Name is optional and will replace the song's English title.
            </p>
            <div className='overflow-x-auto rounded-md border'>
              <table className='w-full text-xs'>
                <thead>
                  <tr className='border-b bg-muted/50'>
                    {Array.from({ length: width }, (_, i) => {
                      const role = roleOf(i)
                      return (
                        <th
                          // biome-ignore lint/suspicious/noArrayIndexKey: columns are positional
                          key={i}
                          className={cn(
                            'max-w-40 px-2 py-1.5 text-left align-bottom font-medium whitespace-nowrap',
                            role && 'bg-primary/10',
                          )}
                        >
                          {role && (
                            <span className='block text-[0.65rem] font-semibold text-primary uppercase'>
                              {ROLE_LABELS[role]}
                            </span>
                          )}
                          <span className='block truncate'>
                            {columnLabel(headers[i] ?? '', i)}
                          </span>
                        </th>
                      )
                    })}
                  </tr>
                </thead>
                <tbody>
                  {sheet.slice(1, PREVIEW_ROWS + 1).map((row, r) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional
                    <tr key={r} className='border-b last:border-b-0'>
                      {Array.from({ length: width }, (_, i) => (
                        <td
                          // biome-ignore lint/suspicious/noArrayIndexKey: columns are positional
                          key={i}
                          className={cn(
                            'max-w-40 truncate px-2 py-1.5 whitespace-nowrap',
                            roleOf(i) && 'bg-primary/5',
                          )}
                        >
                          {row[i]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className='text-sm' aria-live='polite'>
              {!ready
                ? 'Choose the Song ID, Difficulty and Constant columns.'
                : !result
                  ? 'Loading songs...'
                  : `${result.entries.size} constants ready to import${
                      result.skipped ? `, ${result.skipped} rows skipped` : ''
                    }.`}
            </p>
          </>
        )}
        <DialogFooter>
          <Button variant='outline' onClick={() => changeOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={!result?.entries.size}
            onClick={() => {
              if (!result) return
              onImport(result.entries)
              changeOpen(false)
            }}
          >
            Import
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface ColumnSelectProps {
  role: SheetRole
  headers: readonly string[]
  width: number
  value: number | null
  onChange: (index: number | null) => void
}

function ColumnSelect({
  role,
  headers,
  width,
  value,
  onChange,
}: ColumnSelectProps) {
  const id = useId()
  return (
    <div className='grid min-w-0 gap-1.5'>
      <label htmlFor={id} className='text-sm font-medium'>
        {ROLE_LABELS[role]}
      </label>
      <Select
        value={value === null ? (role === 'name' ? NO_COLUMN : '') : `${value}`}
        onValueChange={(next) =>
          onChange(next === NO_COLUMN ? null : Number(next))
        }
      >
        <SelectTrigger id={id} className='w-full min-w-0'>
          <SelectValue placeholder='Choose a column' />
        </SelectTrigger>
        <SelectContent>
          {role === 'name' && <SelectItem value={NO_COLUMN}>None</SelectItem>}
          {Array.from({ length: width }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: columns are positional
            <SelectItem key={i} value={`${i}`}>
              {columnLabel(headers[i] ?? '', i)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
