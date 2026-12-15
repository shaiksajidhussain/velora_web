// Real-music replacement for src/demo/content.ts: same exports, so the site's own Home layouts, screens and Now Playing run unchanged
// on live data. Substituted at build time (vite.play.config.ts); the marketing site never loads this file.
import { be, beEnabled, lastBeError } from './be'
import { useSyncExternalStore } from 'react'
import { remember, type Meta } from './store'

export type Palette = { bg: string; accent: string; wash: string; ink: string }
export type ArtKind = 'sun' | 'waves' | 'blocks' | 'rings' | 'stripes' | 'orb' | 'arches' | 'type' | 'grid' | 'bloom'
export type Track = {
  id: string; title: string; artist: string; album: string; year: number; duration: number; kind: ArtKind; palette: Palette; explicit?: boolean
  root: number; bpm: number; minor: boolean
  provider: 'youtube' | 'audius' | 'jamendo' | 'audiomack' | 'itunes' | 'jiosaavn' | 'local' | 'placeholder'; ref: string; art?: string; url?: string; language?: string
}
export type Artist = { id: string; name: string; hue: number; listeners: string }
export type Item = { id: string; title: string; subtitle: string; track: string; kind: 'album' | 'single' | 'playlist' | 'mix' | 'station' | 'artist'; label?: string; artist?: string }
export type Section = { id: string; eyebrow?: string; title: string; items: Item[] }

// ----- change notification: screens re-render their feed when content or a colour arrives
let version = 0
const ls = new Set<() => void>()
export const bump = () => { version++; ls.forEach((l) => l()) }
/** Shelves changed (new items): only this remounts Home. Palettes, durations and lyrics arriving use bump() and never reset the screen. */
let listVersion = 0
export const bumpLists = () => { listVersion++; bump() }
export const useListVersion = () => useSyncExternalStore((l) => { ls.add(l); return () => ls.delete(l) }, () => listVersion, () => 0)
export const useContentVersion = () => useSyncExternalStore((l) => { ls.add(l); return () => ls.delete(l) }, () => version, () => 0)

// ----- palettes
const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
function hsl(h: number, s: number, l: number) { s /= 100; l /= 100; const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return hex(f(0) * 255, f(8) * 255, f(4) * 255) }
export function hashPalette(seed: string): Palette {
  let h = 7; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const hue = h % 360
  return { bg: hsl(hue, 38, 13), accent: hsl((hue + 20) % 360, 85, 66), wash: hsl((hue + 340) % 360, 45, 32), ink: '#f6f1ea' }
}
const KINDS: ArtKind[] = ['sun', 'waves', 'blocks', 'rings', 'stripes', 'orb', 'arches', 'type', 'grid', 'bloom']

// ----- registry
const registry = new Map<string, Track>()
const PLACEHOLDER: Track = { id: 'ph', title: 'Nothing playing', artist: 'VELORA', album: '', year: 2026, duration: 1, kind: 'orb', palette: hashPalette('velora'), root: 60, bpm: 90, minor: false, provider: 'placeholder', ref: '' }
export const TRACKS: Track[] = []
export const trackById = (id: string): Track => registry.get(id) ?? PLACEHOLDER
export const hasTrack = (id: string) => registry.has(id)
export function upsert(m: Meta & { url?: string; explicit?: boolean; language?: string }): Track {
  const prev = registry.get(m.id)
  const t: Track = { ...(prev ?? { palette: hashPalette(m.id), kind: KINDS[Math.abs(m.id.length * 7 + m.title.length) % KINDS.length], root: 60, bpm: 90, minor: false, year: 2026 }), id: m.id, title: m.title, artist: m.artist, album: m.album ?? '', duration: m.duration || prev?.duration || 0,
    provider: m.provider, ref: m.ref, art: m.art ?? prev?.art, url: m.url ?? prev?.url, explicit: m.explicit, language: m.language ?? prev?.language } as Track
  if (!prev) TRACKS.push(t); else Object.assign(prev, t)
  const out = prev ?? t; registry.set(m.id, out)
  if (m.provider !== 'local') remember({ id: m.id, provider: m.provider, ref: m.ref, title: m.title, artist: m.artist, art: m.art, duration: out.duration, album: m.album, language: out.language } as any)
  if (out.art && !paletteDone.has(out.id)) extractPalette(out)
  return out
}
/** Length of the real recording, kept when a 30 s preview shortens the playable length (lyrics are matched on the real one). */
const fullLen = new Map<string, number>()
export function setDuration(id: string, d: number) { const t = registry.get(id); if (t && isFinite(d) && d > 0 && Math.abs(t.duration - d) > 1) { if (!fullLen.has(id)) fullLen.set(id, t.duration); t.duration = d; bump() } }

// ----- the cover's own colours (adaptive artwork). Images that don't allow pixel reads keep the hashed palette.
const paletteDone = new Set<string>()
function extractPalette(t: Track) {
  paletteDone.add(t.id)
  const img = new Image(); img.crossOrigin = 'anonymous'
  img.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0, 24, 24)
      const px = x.getImageData(0, 0, 24, 24).data; let r = 0, g = 0, b = 0, n = 0, best = { s: -1, r: 0, g: 0, b: 0 }
      for (let i = 0; i < px.length; i += 4) { const R = px[i], G = px[i + 1], B = px[i + 2], mx = Math.max(R, G, B), mn = Math.min(R, G, B), sat = mx ? (mx - mn) / mx : 0, v = mx / 255
        r += R; g += G; b += B; n++; const score = sat * (0.4 + v) * (v < 0.15 ? 0 : 1); if (score > best.s) best = { s: score, r: R, g: G, b: B } }
      r /= n; g /= n; b /= n
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
      const dark = (k: number) => hex(r * k, g * k, b * k)
      let ar = best.r, ag = best.g, ab = best.b; const m = Math.max(ar, ag, ab) || 1; const lift = Math.min(1.6, 200 / m); ar *= lift; ag *= lift; ab *= lift
      t.palette = { bg: dark(0.28), accent: hex(ar, ag, ab), wash: dark(0.55), ink: lum > 0.75 ? '#161616' : '#f6f1ea' }
      bump()
    } catch { /* tainted canvas: keep the hashed palette */ }
  }
  img.src = t.art!
}

// ----- the Home feed: eight permanent sections (the layouts index them by id once, at load), filled in place
const sec = (id: string, title: string, eyebrow: string): Section => ({ id, title, eyebrow, items: [] })
export const HOME_FEED: Section[] = [
  sec('picks', 'Trending music', 'Fresh for you'), sec('discovery', 'Independent artists', 'Audius'), sec('yourStation', 'Your favourites', 'Saved'), sec('recent', 'Recently played', 'Jump back in'),
  sec('madeForYou', 'More to hear', 'Discover'), sec('albums', 'Keep listening', 'Songs'), sec('artists', 'Artists', 'People'), sec('daily', 'Mixes', 'Every day'),
]
export const ARTISTS: Artist[] = []
const ph = (i: number): Item => ({ id: 'ph' + i, title: '…', subtitle: 'Loading', track: 'ph', kind: 'single' })
for (const s of HOME_FEED) s.items = Array.from({ length: 6 }, (_, i) => ph(i))
export const itemFor = (t: Track, kind: Item['kind'] = 'single', label?: string): Item => ({ id: 'i:' + t.id, title: t.title, subtitle: t.artist, track: t.id, kind, label })
export function fillSection(id: string, tracks: Track[], opts: { kind?: Item['kind']; labels?: string[] } = {}) {
  const s = HOME_FEED.find((x) => x.id === id)!; const list = tracks.slice(0, 12)
  const items = list.map((t, i) => itemFor(t, opts.kind, opts.labels?.[i]))
  while (items.length && items.length < 6) items.push({ ...items[items.length % list.length], id: items[items.length % list.length].id + '#' + items.length })   // layouts index a fixed number of tiles
  s.items = items.length ? items : Array.from({ length: 6 }, (_, i) => ph(i)); bumpLists()
}
export function fillArtists(tracks: Track[]) {
  const seen = new Map<string, Track>(); for (const t of tracks) { const n = t.artist.split(',')[0].trim(); if (n && !seen.has(n)) seen.set(n, t) }
  ARTISTS.length = 0; let i = 0
  for (const [name, t] of seen) { ARTISTS.push({ id: 'a:' + name, name, hue: Math.abs([...name].reduce((h, c) => h * 31 + c.charCodeAt(0), 7)) % 360, listeners: t.provider === 'audius' ? 'On Audius' : t.provider === 'jiosaavn' ? 'On JioSaavn' : 'On YouTube' }); if (++i >= 12) break }
  const s = HOME_FEED.find((x) => x.id === 'artists')!
  s.items = ARTISTS.map((a) => ({ id: a.id, title: a.name, subtitle: 'Artist', track: seen.get(a.name)!.id, kind: 'artist' as const, artist: a.id }))
  while (s.items.length && s.items.length < 6) s.items.push({ ...s.items[s.items.length % ARTISTS.length], id: 'dup' + s.items.length })
  if (!s.items.length) s.items = Array.from({ length: 6 }, (_, i) => ph(i))
  bumpLists()
}

// ----- synced lyrics (LRCLIB allows any origin). Only time-synced lyrics are shown: plain text cannot be highlighted truthfully.
type Line = { time: number; text: string }
const lyr = new Map<string, Line[] | 'loading'>()
const clean = (s: string) => s.replace(/\s*[\(\[][^)\]]*(official|video|audio|lyric|visuali[sz]er|remaster|hd|4k|from ")[^)\]]*[\)\]]/gi, '').replace(/\s*-\s*topic$/i, '').trim()
export const lyricsFor = (t: Track): Line[] => {
  const hit = lyr.get(t.id); if (hit && hit !== 'loading') return hit
  if (!hit && t.provider !== 'placeholder' && t.title) {
    lyr.set(t.id, 'loading')
    const q = new URLSearchParams({ track_name: clean(t.title), artist_name: clean(t.artist.split(',')[0]) })
    if (beEnabled) {   // the backend asks LRCLIB with the song's length too, so another recording's lyrics are never used
      be<{ lyrics: { synced: Line[] } }>('/v1/lyrics?' + new URLSearchParams({ title: clean(t.title), artist: clean(t.artist.split(',')[0]), duration: String(Math.round(fullLen.get(t.id) ?? t.duration ?? 0)) })).then((j) => {
        if (j) { lyr.set(t.id, j.lyrics.synced); bump(); return }
        if (lastBeError()?.code === 'no-lyrics') { lyr.set(t.id, []); bump(); return }
        lrclibDirect(t, q)
      }); return []
    }
    lrclibDirect(t, q); return []
  }
  return []
}
function lrclibDirect(t: Track, q: URLSearchParams) {
  {
    fetch('https://lrclib.net/api/search?' + q).then((r) => r.json()).then((rows: any[]) => {
      const x = rows.find((y) => y.syncedLyrics); const lines: Line[] = x ? x.syncedLyrics.split('\n').map((l: string) => { const m = /^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/.exec(l); return m && m[3] ? { time: +m[1] * 60 + +m[2], text: m[3] } : null }).filter(Boolean) : []
      lyr.set(t.id, lines); bump()
    }).catch(() => { lyr.set(t.id, []); bump() })
  }
}
export const lyricsState = (id: string): 'loading' | 'none' | 'ready' => { const h = lyr.get(id); return h === 'loading' || h === undefined ? 'loading' : h.length ? 'ready' : 'none' }

export const fmt = (s: number) => { const v = Math.max(0, Math.floor(isFinite(s) ? s : 0)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}` }
