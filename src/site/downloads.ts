import { useEffect, useState } from 'react'

/**
 * The download buttons' links. Set from the INKU admin page (VELORA tab), served by the INKU API at
 * /v1/public/downloads?app=velora. Until something is set there, or if the API can't be reached,
 * the builds bundled with this site are offered.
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

export function loadBuilds(): Promise<Builds> {
  if (cache) return Promise.resolve(cache)
  inflight ??= fetch(`${API_URL}/v1/public/downloads?app=velora`, { headers: { accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    // Only an answer that names VELORA: an API without ?app support would hand back INKU's links.
    .then((d: Remote) => (cache = merge(d?.app === 'velora' ? d : {})))
  return inflight
}

export function useBuilds(): Builds {
  const [b, setB] = useState<Builds>(cache ?? BUNDLED)
  useEffect(() => { let live = true; void loadBuilds().then((x) => { if (live) setB(x) }); return () => { live = false } }, [])
  return b
}
