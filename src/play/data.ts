// Search and discovery for /play. YouTube goes through our own endpoint (/api/play, official YouTube Data API on the server, with caching and
// quota accounting); Audius is called straight from the browser. Results are cached for a few hours and de-duplicated while in flight.
import { useSyncExternalStore } from 'react'
import { upsert, fillSection, fillArtists, HOME_FEED, type Track } from './content'
import { get as store, update } from './store'
import { be, beEnabled, beProviders, type BeTrack } from './be'

export type Quota = { source: string; searchUsed?: number; searchLimit?: number; unitsUsed?: number; unitLimit?: number; resetsAt?: string; exhausted?: boolean; configured: boolean }
let quota: Quota = { source: 'unknown', configured: true }
const qls = new Set<() => void>()
const setQuota = (q: Partial<Quota>) => { quota = { ...quota, ...q }; qls.forEach((l) => l()) }
export const useQuota = () => useSyncExternalStore((l) => { qls.add(l); return () => qls.delete(l) }, () => quota, () => quota)

type YtItem = { id: string; title: string; artist: string; art?: string; duration: number; explicit?: boolean }
const yt = (x: YtItem): Track => upsert({ id: 'yt:' + x.id, provider: 'youtube', ref: x.id, title: x.title, artist: x.artist, art: x.art, duration: x.duration })
const AU = 'https://api.audius.co/v1', APP = 'velora_web'

// ----- cache: results stay on this device for 6 hours (well inside YouTube's 30-day limit), at most 60 entries
const CK = 'velora.play.cache'; const TTL = 6 * 3600e3
const cache: Record<string, { at: number; v: unknown }> = (() => { try { return JSON.parse(localStorage.getItem(CK) ?? '{}') } catch { return {} } })()
const putCache = (k: string, v: unknown) => { cache[k] = { at: Date.now(), v }; const keys = Object.keys(cache).sort((a, b) => cache[b].at - cache[a].at); for (const o of keys.slice(60)) delete cache[o]; try { localStorage.setItem(CK, JSON.stringify(cache)) } catch { /* full */ } }
const fromCache = <T,>(k: string, ignoreAge = false): T | undefined => { const h = cache[k]; return h && (ignoreAge || Date.now() - h.at < TTL) ? (h.v as T) : undefined }
const inflight = new Map<string, Promise<any>>()
const once = <T,>(k: string, f: () => Promise<T>) => { const h = inflight.get(k); if (h) return h as Promise<T>; const p = f().finally(() => inflight.delete(k)); inflight.set(k, p); return p }

async function ytApi(path: string, key: string): Promise<{ items: YtItem[]; error?: string }> {
  const hit = fromCache<YtItem[]>(key); if (hit) return { items: hit }
  return once(key, async () => {
    try {
      const r = await fetch(path); const j = await r.json().catch(() => ({}))
      if (j.quota) setQuota({ ...j.quota, configured: true })
      if (r.status === 429) { setQuota({ exhausted: true }); const stale = fromCache<YtItem[]>(key, true); return { items: stale ?? [], error: 'quota' } }
      if (r.status === 501 || r.status === 404) { setQuota({ configured: false }); return { items: [], error: 'not-configured' } }
      if (!r.ok) return { items: fromCache<YtItem[]>(key, true) ?? [], error: 'unavailable' }
      setQuota({ exhausted: false, source: j.source ?? quota.source }); putCache(key, j.items); return { items: j.items as YtItem[] }
    } catch { return { items: fromCache<YtItem[]>(key, true) ?? [], error: 'offline' } }
  })
}
export type SearchResult = { youtube: Track[]; audius: Track[]; previews: Track[]; jiosaavn: Track[]; ytError?: string }
// YouTube Music results play in the same visible YouTube player as official-API results, so both become one `youtube` track.
const fromBe = (x: BeTrack): Track => upsert({ id: x.provider === 'ytmusic' ? 'yt:' + x.ref : x.id, provider: (x.provider === 'ytmusic' ? 'youtube' : x.provider) as any, ref: x.ref, title: x.title, artist: x.artist, art: x.art, duration: x.duration, album: x.album, explicit: x.explicit, language: x.language })
/** YouTube is only "not configured" when the backend says so; the quota flag is set from the same answer. */
async function beYoutubeState(): Promise<string | undefined> {
  const ps = await beProviders(); const y = ps?.filter((p) => p.id === 'youtube' || p.id === 'ytmusic'); const on = y?.some((p) => p.configured)
  if (y?.length && !on) { setQuota({ configured: false }); return 'not-configured' } else if (on) setQuota({ configured: true })
  return undefined
}
const dedupe = (a: Track[]) => a.filter((t, i) => a.findIndex((u) => u.id === t.id) === i)
async function backendSearch(q: string, filter: 'all' | 'youtube' | 'audius' | 'previews' | 'jiosaavn'): Promise<SearchResult | null> {
  const region = store().settings.region
  const prov = filter === 'youtube' ? ['youtube', 'ytmusic'] : filter === 'audius' ? ['audius', 'jamendo'] : filter === 'previews' ? ['itunes'] : filter === 'jiosaavn' ? ['jiosaavn'] : ['jiosaavn', 'ytmusic', 'youtube', 'audius', 'jamendo', 'itunes']
  const get = (list: string[]) => be<{ byProvider: Record<string, BeTrack[]>; notes: { provider: string; ok: boolean; error?: string }[] }>(`/v1/search?q=${encodeURIComponent(q)}&region=${region}&limit=20&providers=${list.join(',')}`)
  const j = prov.length ? await get(prov) : ({ byProvider: {}, notes: [] } as any)
  if (!j) return null
  const g = (...ids: string[]) => ids.flatMap((i) => j.byProvider[i] ?? []).map(fromBe)
  const yq = j.notes.find((n: any) => (n.provider === 'youtube' || n.provider === 'ytmusic') && !n.ok && !j.notes.some((m: any) => (m.provider === 'youtube' || m.provider === 'ytmusic') && m.ok))
  if (yq?.error === 'quota') setQuota({ exhausted: true })
  const ytError = yq ? (yq.error === 'quota' ? 'quota' : 'unavailable') : filter !== 'audius' && filter !== 'previews' && filter !== 'jiosaavn' ? await beYoutubeState() : undefined
  return { youtube: dedupe(g('ytmusic', 'youtube')), audius: g('audius', 'jamendo'), previews: g('itunes'), jiosaavn: g('jiosaavn'), ytError }
}
export async function searchAll(q: string, filter: 'all' | 'youtube' | 'audius' | 'previews' | 'jiosaavn' = 'all'): Promise<SearchResult> {
  if (beEnabled) { const r = await backendSearch(q, filter); if (r) return r }
  const region = store().settings.region
  if (filter === 'previews' || filter === 'jiosaavn') return { youtube: [], audius: [], previews: [], jiosaavn: [] }
  const [y, a] = await Promise.all([
    filter === 'audius' ? { items: [] as YtItem[], error: undefined } : ytApi(`/api/play?op=search&q=${encodeURIComponent(q)}&region=${region}`, 'yt:s:' + region + ':' + q.toLowerCase()),
    filter === 'youtube' ? [] : audiusSearch(q),
  ])
  return { youtube: y.items.map(yt), audius: a as Track[], previews: [], jiosaavn: [], ytError: (y as any).error }
}
async function audiusSearch(q: string): Promise<Track[]> {
  const key = 'au:s:' + q.toLowerCase(); const hit = fromCache<any[]>(key)
  const rows = hit ?? await once(key, async () => { try { const j = await (await fetch(`${AU}/tracks/search?query=${encodeURIComponent(q)}&app_name=${APP}`)).json(); const d = (j.data ?? []).filter((t: any) => t.is_streamable !== false).slice(0, 20); putCache(key, d); return d } catch { return fromCache<any[]>(key, true) ?? [] } })
  return rows.map(auTrack)
}
const auTrack = (t: any) => upsert({ id: 'au:' + t.id, provider: 'audius', ref: t.id, title: t.title, artist: t.user?.name ?? 'Unknown artist', art: t.artwork?.['480x480'] ?? t.artwork?.['150x150'], duration: t.duration ?? 0 })

// ----- Home
let homeLoaded = false
let fallback: { recent: Track[]; fav: Track[] } = { recent: [], fav: [] }
export async function loadHome(force = false) {
  if (homeLoaded && !force) return; homeLoaded = true
  const region = store().settings.region
  const home = beEnabled ? await be<{ shelves: { id: string; items: BeTrack[] }[] }>(`/v1/home?region=${region}`) : null
  const [trend, au] = home ? [{ items: [] as YtItem[], error: await beYoutubeState() }, [] as any[]] : await Promise.all([ytApi(`/api/play?op=trending&region=${region}`, 'yt:t:' + region), once('au:trend', async () => { const k = 'au:trend'; const hit = fromCache<any[]>(k); if (hit) return hit; try { const j = await (await fetch(`${AU}/tracks/trending?app_name=${APP}`)).json(); const d = (j.data ?? []).filter((t: any) => t.is_streamable !== false).slice(0, 14); putCache(k, d); return d } catch { return fromCache<any[]>(k, true) ?? [] } })])
  const shelf = (id: string) => (home?.shelves.find((x) => x.id === id)?.items ?? []).map(fromBe)
  const yts = home ? dedupe([...shelf('trending-ytmusic'), ...shelf('trending-youtube')]) : trend.items.map(yt), jio = home ? shelf('trending-jiosaavn') : [], aus = home ? [...shelf('trending-audius'), ...shelf('trending-jamendo')] : au.map(auTrack)
  const lead = region === 'IN' && jio.length ? [...jio, ...yts].slice(0, 20) : yts.length ? yts : jio.length ? jio : aus.length > 12 ? aus.slice(0, 16) : []
  if (lead.length) { fillSection('picks', lead.slice(0, 8), { labels: ['Trending', 'New', '', ''] }); fillSection('albums', lead.slice(4)); fillSection('madeForYou', lead.slice(2, 12).reverse(), { kind: 'playlist' }); fillSection('daily', [...lead].sort(() => 0.5 - Math.random()), { kind: 'mix' }) }
  if (aus.length) fillSection('discovery', aus, { kind: 'station' })
  fallback = { recent: yts.slice(6, 18), fav: (aus.length ? aus : yts.slice(10, 22)) }
  fillArtists([...jio, ...yts, ...aus]); refreshPersonal()
  return { ytError: trend.error }
}
/** Sections made from this device's own data: recently played and favourites. */
export function refreshPersonal() {
  const s = store()
  const rec = s.history.map((h) => h.id).filter((x, i, a) => a.indexOf(x) === i).slice(0, 12).map((id) => s.meta[id]).filter(Boolean).map((m) => upsert(m))
  const fav = s.favourites.slice(0, 12).map((id) => s.meta[id]).filter(Boolean).map((m) => upsert(m))
  // Until the listener has history or favourites, these shelves show suggestions under honest titles.
  const sec = (id: string, title: string, eyebrow: string) => { const x = HOME_FEED.find((h) => h.id === id); if (x) { x.title = title; x.eyebrow = eyebrow } }
  if (rec.length) { sec('recent', 'Recently played', 'Jump back in'); fillSection('recent', rec) } else if (fallback.recent.length) { sec('recent', 'Start here', 'Suggested'); fillSection('recent', fallback.recent) }
  if (fav.length) { sec('yourStation', 'Your favourites', 'Saved'); fillSection('yourStation', fav) } else if (fallback.fav.length) { sec('yourStation', 'Also popular', 'Suggested'); fillSection('yourStation', fallback.fav, { kind: 'station' }) }
}
export const clearSearchCache = () => { for (const k of Object.keys(cache)) delete cache[k]; localStorage.removeItem(CK) }
export const regionOptions = [['IN', 'India'], ['US', 'United States'], ['GB', 'United Kingdom'], ['KR', 'South Korea'], ['AE', 'UAE'], ['SG', 'Singapore'], ['AU', 'Australia'], ['CA', 'Canada']]
export const setRegion = (r: string) => { update((d) => { d.settings.region = r }); loadHome(true) }
