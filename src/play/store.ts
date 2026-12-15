// Persistent state for VELORA Web: everything stays in this browser (localStorage). Nothing is sent anywhere.
import { useSyncExternalStore } from 'react'

const K = 'velora.play.'
export type Meta = { id: string; provider: 'youtube' | 'audius' | 'jamendo' | 'audiomack' | 'itunes' | 'jiosaavn' | 'local'; ref: string; title: string; artist: string; art?: string; duration: number; album?: string; language?: string }
export type Playlist = { id: string; name: string; ids: string[]; created: number }
export type HistoryEntry = { id: string; at: number }
type Data = {
  meta: Record<string, Meta>         // every track we may need to show again (favourites, history, playlists, queue)
  favourites: string[]
  playlists: Playlist[]
  history: HistoryEntry[]            // most recent first, capped
  listenMs: Record<string, number>   // total listened time per day (yyyy-mm-dd), for the statistics
  trackMs: Record<string, number>    // total listened time per track
  queue: { ids: string[]; index: number }
  settings: { volume: number; shuffle: boolean; repeat: 'off' | 'all' | 'one'; region: string }
}
const DEFAULT: Data = { meta: {}, favourites: [], playlists: [], history: [], listenMs: {}, trackMs: {}, queue: { ids: [], index: 0 }, settings: { volume: 0.8, shuffle: false, repeat: 'off', region: 'IN' } }

function load(): Data {
  const out: Data = structuredClone(DEFAULT)
  try { const raw = JSON.parse(localStorage.getItem(K + 'data') ?? '{}'); for (const k of Object.keys(DEFAULT) as (keyof Data)[]) if (raw[k] !== undefined) (out as any)[k] = raw[k] } catch { /* a damaged blob starts fresh */ }
  return out
}
let data = load()
const ls = new Set<() => void>()
let saveT = 0
export const get = () => data
const flush = () => { try { localStorage.setItem(K + 'data', JSON.stringify(data)) } catch { /* quota full: keep working in memory */ } }
addEventListener('pagehide', flush); addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush() })
export function update(fn: (d: Data) => void) {
  data = structuredClone(data); fn(data)
  clearTimeout(saveT); saveT = window.setTimeout(flush, 200)
  ls.forEach((l) => l())
}
export function useStore<T>(sel: (d: Data) => T): T { const g = () => sel(data); return useSyncExternalStore((l) => { ls.add(l); return () => ls.delete(l) }, g, g) }

// ----- helpers
export const today = () => new Date().toISOString().slice(0, 10)
export function remember(m: Meta) { if (get().meta[m.id]?.title === m.title && get().meta[m.id]?.art === m.art) return; update((d) => { d.meta[m.id] = m }) }
export function addHistory(id: string) { update((d) => { d.history = [{ id, at: Date.now() }, ...d.history.filter((h, i) => i > 0 || h.id !== id)].slice(0, 500) }) }
export function addListen(id: string, ms: number) { update((d) => { const t = today(); d.listenMs[t] = (d.listenMs[t] ?? 0) + ms; d.trackMs[id] = (d.trackMs[id] ?? 0) + ms }) }
export const isFav = (id: string) => get().favourites.includes(id)
export function toggleFav(id: string) { update((d) => { d.favourites = d.favourites.includes(id) ? d.favourites.filter((x) => x !== id) : [id, ...d.favourites] }) }
export function createPlaylist(name: string, ids: string[] = []) { const p: Playlist = { id: crypto.randomUUID(), name: name.trim() || 'New playlist', ids, created: Date.now() }; update((d) => { d.playlists = [p, ...d.playlists] }); return p }
export function addToPlaylist(pid: string, id: string) { update((d) => { const p = d.playlists.find((x) => x.id === pid); if (p && !p.ids.includes(id)) p.ids.push(id) }) }
export function removeFromPlaylist(pid: string, id: string) { update((d) => { const p = d.playlists.find((x) => x.id === pid); if (p) p.ids = p.ids.filter((x) => x !== id) }) }
export function renamePlaylist(pid: string, name: string) { update((d) => { const p = d.playlists.find((x) => x.id === pid); if (p) p.name = name }) }
export function deletePlaylist(pid: string) { update((d) => { d.playlists = d.playlists.filter((x) => x.id !== pid) }) }
export function clearHistory() { update((d) => { d.history = []; d.listenMs = {}; d.trackMs = {} }) }

// ----- backup: one JSON file with everything the user made (appearance is added by the caller)
export function exportData() { return JSON.stringify({ kind: 'velora-web-backup', version: 1, at: new Date().toISOString(), data: { ...get(), meta: undefined, metaOf: undefined }, meta: get().meta }) }
export function importData(text: string): { ok: boolean; message: string } {
  try {
    const j = JSON.parse(text); if (j.kind !== 'velora-web-backup' || !j.data) return { ok: false, message: 'This is not a VELORA Web backup.' }
    update((d) => { for (const k of ['favourites', 'playlists', 'history', 'listenMs', 'trackMs', 'queue', 'settings'] as const) if (j.data[k] !== undefined) (d as any)[k] = j.data[k]; if (j.meta) d.meta = { ...d.meta, ...j.meta } })
    return { ok: true, message: 'Backup restored.' }
  } catch { return { ok: false, message: 'That file could not be read.' } }
}
export function storageUsage() { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; n += k.length + (localStorage.getItem(k)?.length ?? 0) } return n * 2 }
