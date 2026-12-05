// The website's view of the update service (/api/updates/*, same origin). Shapes mirror
// server/ota/model.ts. One request per page view, shared by every component that asks.
import { useEffect, useState } from 'react'

export type Platform = 'android' | 'ios'
export type Channel = 'stable' | 'beta' | 'alpha'

export interface Release {
  id: string
  platform: Platform
  version: string
  build: number
  channel: Channel
  date: string
  minOS: string
  fileName: string
  size: number
  sha256: string
  downloadUrl: string
  releaseUrl: string
  highlights: string[]
  notes: string
  downloads: number
  withdrawn: boolean
}

export type ReleaseLists = Record<Platform, Release[]>
export type Loaded = { state: 'loading' } | { state: 'ready'; releases: ReleaseLists } | { state: 'unavailable' }

/** The API's base: same origin when deployed; VITE_UPDATES_API overrides for a separate host. */
export const API_BASE = ((import.meta.env.VITE_UPDATES_API as string | undefined) ?? '').replace(/\/$/, '')
export const SOURCE_URL = `${API_BASE || (typeof location !== 'undefined' ? location.origin : '')}/source.json`

let inflight: Promise<Loaded> | null = null
export function loadReleases(): Promise<Loaded> {
  inflight ??= fetch(`${API_BASE}/api/updates/releases?channel=alpha`, { headers: { accept: 'application/json' } })
    .then(async (r) => {
      if (!r.ok) return { state: 'unavailable' } as const
      const d = (await r.json()) as { releases?: Partial<ReleaseLists> }
      return { state: 'ready', releases: { android: d.releases?.android ?? [], ios: d.releases?.ios ?? [] } } as const
    })
    .catch(() => ({ state: 'unavailable' }) as const)
  return inflight
}

export function useReleases(): Loaded {
  const [s, set] = useState<Loaded>({ state: 'loading' })
  useEffect(() => { let live = true; void loadReleases().then((x) => { if (live) set(x) }); return () => { live = false } }, [])
  return s
}

const CHANNEL_ORDER: Channel[] = ['stable', 'beta', 'alpha']
/** The newest release a person on `channel` would be offered. */
export function latest(list: Release[], channel: Channel): Release | undefined {
  const allowed = CHANNEL_ORDER.slice(0, CHANNEL_ORDER.indexOf(channel) + 1)
  return list.find((r) => allowed.includes(r.channel) && !r.withdrawn)
}

export const formatSize = (bytes: number) => bytes >= 1e6 ? `${(bytes / 1e6).toFixed(bytes >= 1e8 ? 0 : 1)} MB` : `${Math.round(bytes / 1e3)} KB`
export const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
