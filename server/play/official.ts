// Search and discovery for VELORA Web through the official YouTube Data API v3 (production path).
// Nothing here touches the player: playback is always YouTube's own visible embed. The key stays on
// the server; results are cached in memory (6 h, well inside the 30-day limit for API data) and a
// quota ledger keeps us under the daily limits (search.list has its own 100/day bucket).
// Not wired to a deployed function yet: see PLAY-PRODUCTION.md.
export type PlayItem = { id: string; title: string; artist: string; art?: string; duration: number }
export type Quota = { source: 'official'; searchUsed: number; searchLimit: number; unitsUsed: number; unitLimit: number; resetsAt: string; exhausted: boolean }
export type PlayResult = { status: number; body: { items?: PlayItem[]; source?: string; quota?: Quota; error?: string } }

import { pickAlternative } from '../../src/play/match.js'
const API = 'https://www.googleapis.com/youtube/v3'
const TTL = 6 * 3600e3
const SEARCH_LIMIT = 100, UNIT_LIMIT = 10_000, SAFETY = 5   // keep a few calls spare for the next day's start

const pacificDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(d)
const ledger = { day: pacificDay(), search: 0, units: 0, blockedUntilDay: '' as string }
function roll() { const d = pacificDay(); if (d !== ledger.day) { ledger.day = d; ledger.search = 0; ledger.units = 0; ledger.blockedUntilDay = '' } }
function resetsAt() { // next midnight Pacific, approximated from the current Pacific wall clock
  const now = new Date(); const p = new Date(now.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }))
  const next = new Date(p); next.setHours(24, 0, 0, 0)
  return new Date(now.getTime() + (next.getTime() - p.getTime())).toISOString()
}
export const quota = (): Quota => { roll(); return { source: 'official', searchUsed: ledger.search, searchLimit: SEARCH_LIMIT, unitsUsed: ledger.units, unitLimit: UNIT_LIMIT,
  resetsAt: resetsAt(), exhausted: ledger.blockedUntilDay === ledger.day || ledger.search >= SEARCH_LIMIT - SAFETY } }

const cache = new Map<string, { at: number; v: PlayItem[] }>()
const inflight = new Map<string, Promise<PlayResult>>()

class QuotaError extends Error {}
async function call(path: string, params: Record<string, string>, key: string, cost: number, search = false) {
  roll()
  if (ledger.blockedUntilDay === ledger.day || (search && ledger.search >= SEARCH_LIMIT - SAFETY) || ledger.units + cost > UNIT_LIMIT) throw new QuotaError()
  const u = new URL(`${API}/${path}`); for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v); u.searchParams.set('key', key)
  const r = await fetch(u); ledger.units += cost; if (search) ledger.search++
  if (r.status === 403 || r.status === 429) {
    const j = await r.json().catch(() => ({})) as { error?: { errors?: { reason?: string }[] } }
    if (j.error?.errors?.some((e) => /quota|rateLimit/i.test(e.reason ?? ''))) { ledger.blockedUntilDay = ledger.day; throw new QuotaError() }
    throw new Error('forbidden')
  }
  if (!r.ok) throw new Error('upstream ' + r.status)
  return r.json() as Promise<any>
}

const seconds = (iso: string) => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso) ?? []; return (+(m[1] ?? 0)) * 86400 + (+(m[2] ?? 0)) * 3600 + (+(m[3] ?? 0)) * 60 + +(m[4] ?? 0) }
const clean = (s: string) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const artistOf = (channel: string) => clean(channel).replace(/ - Topic$/, '').replace(/VEVO$/i, '')
const best = (t: Record<string, { url: string }> | undefined) => t?.high?.url ?? t?.medium?.url ?? t?.default?.url

/** 1 unit: durations and the "can be embedded" flag for up to 50 videos. */
const regionOk = (v: any, region: string) => { const r = v.contentDetails?.regionRestriction; if (!r) return true; if (r.blocked?.includes(region)) return false; if (r.allowed && !r.allowed.includes(region)) return false; return true }
async function details(ids: string[], key: string, region = 'US'): Promise<PlayItem[]> {
  if (!ids.length) return []
  const j = await call('videos', { part: 'snippet,contentDetails,status', id: ids.join(','), maxResults: '50' }, key, 1)
  return (j.items ?? []).filter((v: any) => v.status?.embeddable !== false && v.status?.privacyStatus !== 'private' && regionOk(v, region))
    .map((v: any): PlayItem => ({ id: v.id, title: clean(v.snippet.title), artist: artistOf(v.snippet.channelTitle), art: best(v.snippet.thumbnails), duration: seconds(v.contentDetails.duration) }))
    .filter((x: PlayItem) => x.duration >= 30 && x.duration <= 3 * 3600)
}

export async function search(q: string, region: string, key: string): Promise<PlayItem[]> {
  const j = await call('search', { part: 'snippet', type: 'video', videoCategoryId: '10', videoEmbeddable: 'true', videoSyndicated: 'true', maxResults: '15', q, regionCode: region, safeSearch: 'none' }, key, 100, true)
  return details((j.items ?? []).map((x: any) => x.id?.videoId).filter(Boolean), key, region)
}
export async function trending(region: string, key: string): Promise<PlayItem[]> {
  const j = await call('videos', { part: 'snippet,contentDetails,status', chart: 'mostPopular', videoCategoryId: '10', regionCode: region, maxResults: '40' }, key, 1)
  return (j.items ?? []).filter((v: any) => v.status?.embeddable !== false && regionOk(v, region))
    .map((v: any): PlayItem => ({ id: v.id, title: clean(v.snippet.title), artist: artistOf(v.snippet.channelTitle), art: best(v.snippet.thumbnails), duration: seconds(v.contentDetails.duration) }))
}

export type Adapter = (op: string, q: string, region: string) => Promise<PlayItem[]>
export type PlayParams = { op: string; q?: string; region?: string; title?: string; artist?: string; duration?: string; exclude?: string }
/** `op`: "search", "trending", or "alt" (another embeddable upload of the same song). The key comes from the environment, never from the request. */
export async function handlePlay(op: string, q: string, region: string, key: string | undefined, adapter?: Adapter, alt?: { title: string; artist: string; duration: number; exclude: string }): Promise<PlayResult> {
  region = /^[A-Z]{2}$/.test(region) ? region : 'US'; q = q.trim().slice(0, 100)
  if (op !== 'search' && op !== 'trending' && op !== 'alt') return { status: 400, body: { error: 'bad op' } }
  if (op === 'search' && q.length < 2) return { status: 400, body: { error: 'query too short' } }
  if (op === 'alt') { if (!alt || alt.title.length < 2) return { status: 400, body: { error: 'bad song' } }; q = `${alt.title} ${alt.artist.split(',')[0]}`.slice(0, 100) }
  if (!key && !adapter) return { status: 501, body: { error: 'not configured' } }
  const ck = `${op}|${region}|${q.toLowerCase()}`
  const finish = (items: PlayItem[], quotaNow: boolean): PlayResult => {
    if (op !== 'alt') return { status: 200, body: { items, source: key ? 'official' : 'dev', quota: key && quotaNow ? quota() : undefined } }
    const m = pickAlternative({ title: alt!.title, artist: alt!.artist, duration: alt!.duration }, items, alt!.exclude)
    return m ? { status: 200, body: { items: [{ id: m.id, title: m.title, artist: m.artist, art: m.art, duration: m.duration }], source: key ? 'official' : 'dev', quota: key ? quota() : undefined } } : { status: 404, body: { error: 'no-match', quota: key ? quota() : undefined } }
  }
  const hit = cache.get(ck); if (hit && Date.now() - hit.at < TTL) return finish(hit.v, true)
  const h = inflight.get(ck); if (h && op !== 'alt') return h
  const p = (async (): Promise<PlayResult> => {
    try {
      const o = op === 'alt' ? 'search' : op
      const items = key ? (o === 'search' ? await search(q, region, key) : await trending(region, key)) : await adapter!(op, q, region)
      if (items.length) cache.set(ck, { at: Date.now(), v: items })
      if (cache.size > 500) for (const k of [...cache.keys()].slice(0, 100)) cache.delete(k)
      return finish(items, true)
    } catch (e) {
      if (e instanceof QuotaError) { const stale = cache.get(ck); return { status: 429, body: { error: 'quota', items: op === 'alt' ? undefined : stale?.v, quota: quota() } } }
      return { status: 502, body: { error: 'unavailable' } }
    }
  })().finally(() => inflight.delete(ck))
  if (op !== 'alt') inflight.set(ck, p); return p
}
