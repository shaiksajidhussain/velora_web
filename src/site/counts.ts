import { useEffect, useState } from 'react'
import { loadReleases } from './updatesApi'

/**
 * The public numbers on the home page, all real:
 *  - visitors: page views counted by the INKU API since counting began;
 *  - downloads: every download GitHub has counted for any published VELORA build, which already
 *    includes the clicks on this site's buttons and the downloads from before the counter existed.
 */
const API_URL = (import.meta.env.VITE_DOWNLOADS_API as string | undefined) ?? 'https://inkube.vercel.app'

export interface PublicCounts { views: number | null; since: string | null; downloads: number | null }

async function load(): Promise<PublicCounts> {
  const [views, gh] = await Promise.all([
    fetch(`${API_URL}/v1/public/counts?app=velora`).then((r) => (r.ok ? r.json() : null)).catch(() => null) as Promise<{ views?: number; since?: string | null } | null>,
    loadReleases(),
  ])
  const downloads = gh.state === 'ready' ? [...gh.releases.ios, ...gh.releases.android].reduce((n, r) => n + r.downloads, 0) : null
  return { views: typeof views?.views === 'number' ? views.views : null, since: views?.since ?? null, downloads }
}

let inflight: Promise<PublicCounts> | null = null
export function usePublicCounts(): PublicCounts | null {
  const [c, setC] = useState<PublicCounts | null>(null)
  useEffect(() => { let live = true; void (inflight ??= load()).then((x) => { if (live) setC(x) }); return () => { live = false } }, [])
  return c
}
