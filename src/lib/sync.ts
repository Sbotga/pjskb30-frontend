import type { Clear } from '@/stores/clears'

const API_URL = import.meta.env.VITE_API_URL ?? ''

export type Clears = Record<string, Clear>

export interface SyncUser {
  discord_id: string
  username: string
  global_name: string | null
  avatar_url: string
}

export interface RemoteSave {
  // false until the account's first upload
  exists: boolean
  clears: Clears
  updated_at: number | null
}

export const loginUrl = (): string => `${API_URL}/api/sync/login`

export async function fetchSyncEnabled(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/sync/status`)
    if (!res.ok) return false
    const data: { enabled: boolean } = await res.json()
    return data.enabled
  } catch {
    return false
  }
}

const auth = (token: string): HeadersInit => ({
  Authorization: `Bearer ${token}`,
})

export async function fetchMe(token: string): Promise<SyncUser | null> {
  try {
    const res = await fetch(`${API_URL}/api/sync/me`, { headers: auth(token) })
    return res.ok ? res.json() : null
  } catch {
    return null
  }
}

export class SyncUnauthorized extends Error {}

export async function fetchRemoteSave(token: string): Promise<RemoteSave> {
  const res = await fetch(`${API_URL}/api/sync/save`, { headers: auth(token) })
  if (res.status === 401) throw new SyncUnauthorized()
  if (!res.ok) throw new Error(`Couldn't load your cloud save (${res.status})`)
  return res.json()
}

export async function putRemoteSave(
  token: string,
  clears: Clears,
): Promise<number> {
  const res = await fetch(`${API_URL}/api/sync/save`, {
    method: 'PUT',
    headers: { ...auth(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ clears }),
  })
  if (!res.ok) throw new Error(`Couldn't save to the cloud (${res.status})`)
  const data: { updated_at: number } = await res.json()
  return data.updated_at
}

const RANK: Record<Clear, number> = { fc: 1, ap: 2 }

export const clearCount = (clears: Clears): number => Object.keys(clears).length

export function clearsEqual(a: Clears, b: Clears): boolean {
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) return false
  return keys.every((key) => a[key] === b[key])
}

// union of both sides; the higher mark wins per chart (ap beats fc)
export function mergeClears(a: Clears, b: Clears): Clears {
  const out: Clears = { ...a }
  for (const [id, mark] of Object.entries(b)) {
    const current = out[id]
    if (!current || RANK[mark] > RANK[current]) out[id] = mark
  }
  return out
}

// reads the token (or error) Discord left in the URL fragment, then strips it
export function takeTokenFromUrl(): { token?: string; error?: string } {
  const hash = window.location.hash.replace(/^#/, '')
  if (!hash) return {}
  const params = new URLSearchParams(hash)
  const token = params.get('sync_token') ?? undefined
  const error = params.get('sync_error') ?? undefined
  if (token || error) {
    history.replaceState(
      null,
      '',
      window.location.pathname + window.location.search,
    )
  }
  return { token, error }
}
