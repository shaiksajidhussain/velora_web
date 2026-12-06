import { useEffect, useState } from 'react'

/**
 * The public numbers on the home page, all real:
 *  - visitors: page views counted by the INKU API since counting began;
 *  - downloads: GitHub's own download total for the VELORA builds on the day counting began
 *    (BASELINE), plus every click on a download button counted since. A click is added the moment
 *    it happens, so the number moves at once instead of waiting for GitHub's counter.
 */
const API_URL = (import.meta.env.VITE_DOWNLOADS_API as string | undefined) ?? 'https://inkube.vercel.app'

/** GitHub's download total for all VELORA builds on 2026-12-07, the day the counter began. */
export const DOWNLOADS_BASELINE = 105

export interface PublicCounts { views: number | null; since: string | null; downloads: number | null }

async function load(): Promise<PublicCounts> {
  const d = await fetch(`${API_URL}/v1/public/counts?app=velora`).then((r) => (r.ok ? r.json() : null)).catch(() => null) as
    { views?: number; since?: string | null; downloads?: { total?: number } } | null
  return {
    views: typeof d?.views === 'number' ? d.views : null,
    since: d?.since ?? null,
    downloads: DOWNLOADS_BASELINE + (typeof d?.downloads?.total === 'number' ? d.downloads.total : 0),
  }
}

let inflight: Promise<PublicCounts> | null = null
export function usePublicCounts(): PublicCounts | null {
  const [c, setC] = useState<PublicCounts | null>(null)
  useEffect(() => { let live = true; void (inflight ??= load()).then((x) => { if (live) setC(x) }); return () => { live = false } }, [])
  return c
}
