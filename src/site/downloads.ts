import { useEffect, useState } from 'react'
import { formatSize, latest, loadReleases } from './updatesApi'

/**
 * The download buttons' links, in order of preference:
 *   1. the latest stable release on GitHub Releases, from this site's update service;
 *   2. while that has nothing (before the first GitHub release is published), the links set in the
 *      INKU admin page (the temporary Google Drive fallback), from /v1/public/downloads?app=velora;
 *   3. the builds bundled with this site.
 */
const API_URL = (import.meta.env.VITE_DOWNLOADS_API as string | undefined) ?? 'https://inkube.vercel.app'

export interface Build { url: string; version: string; size?: string }
export interface Builds { ios: Build; android: Build }

export const BUNDLED: Builds = {
  ios: { url: 'downloads/VELORA-iOS-1.0.2.ipa', version: '1.0.2', size: '44 MB' },
  android: { url: 'downloads/VELORA-Android-1.0.0.apk', version: '1.0.0', size: '45 MB' },
}

type Remote = { app?: string } & Partial<Record<keyof Builds, { url?: string; version?: string; size?: string }>>
let cache: Builds | null = null
let inflight: Promise<Builds> | null = null

function merge(d: Remote): Builds {
  const pick = (k: keyof Builds): Build => {
    const r = d[k]
    // An admin entry replaces the whole build, so an old size never sits beside a new link.
    return r?.url?.startsWith('https://') ? { url: r.url, version: r.version ?? '', size: r.size } : BUNDLED[k]
  }
  return { ios: pick('ios'), android: pick('android') }
}

function legacy(): Promise<Builds> {
  return fetch(`${API_URL}/v1/public/downloads?app=velora`, { headers: { accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    // Only an answer that names VELORA: an API without ?app support would hand back INKU's links.
    .then((d: Remote) => merge(d?.app === 'velora' ? d : {}))
}

export function loadBuilds(): Promise<Builds> {
  if (cache) return Promise.resolve(cache)
  inflight ??= Promise.all([loadReleases(), legacy()]).then(([gh, old]) => {
    const pick = (k: keyof Builds): Build => {
      const r = gh.state === 'ready' ? latest(gh.releases[k], 'stable') : undefined
      return r ? { url: r.downloadUrl, version: r.version, size: formatSize(r.size) } : old[k]
    }
    return (cache = { ios: pick('ios'), android: pick('android') })
  })
  return inflight
}

/** The download links; `loaded` is false while the bundled ones stand in for the real answer. */
export function useBuilds(): Builds & { loaded: boolean } {
  const [b, setB] = useState<Builds | null>(cache)
  useEffect(() => { let live = true; void loadBuilds().then((x) => { if (live) setB(x) }); return () => { live = false } }, [])
  return { ...(b ?? BUNDLED), loaded: b !== null }
}
