// Real replacement for src/engine/player.ts: the same exports (usePlayer, play, pause, seek, next, ...), but the sound is real.
//  - YouTube tracks play in YouTube's own embedded player, which stays visible (see YouTubeDock). Nothing is extracted or proxied.
//  - Audius tracks and local files play in our own <audio> element, with Media Session lock-screen controls.
import { useSyncExternalStore } from 'react'
import { trackById, hasTrack, upsert, setDuration, bump, HOME_FEED, type Track } from './content'
import { addHistory, addListen, get as store, isFav, toggleFav, update } from './store'
import { toast } from './ui'
import { be, beEnabled, bePlayback } from './be'

export type Repeat = 'off' | 'all' | 'one'
type State = { queue: string[]; index: number; playing: boolean; offset: number; since: number; shuffle: boolean; repeat: Repeat; volume: number; liked: string[]; audio: boolean; status: 'idle' | 'loading' | 'playing' | 'paused' | 'error'; bad: string[]; notice: string | null; altOf: string | null }
const s0 = store()
let state: State = { queue: [], index: 0, playing: false, offset: 0, since: 0, shuffle: s0.settings.shuffle, repeat: s0.settings.repeat, volume: s0.settings.volume, liked: s0.favourites, audio: true, status: 'idle', bad: [], notice: null, altOf: null }
const ls = new Set<() => void>()
const emit = () => ls.forEach((l) => l())
const set = (p: Partial<State>) => { state = { ...state, ...p }; emit() }
const subscribe = (l: () => void) => { ls.add(l); return () => ls.delete(l) }
export function usePlayer<T>(sel: (s: State) => T): T { const g = () => sel(state); return useSyncExternalStore(subscribe, g, g) }
export const currentTrack = (): Track => trackById(state.queue[state.index])
export const useCurrentTrack = () => usePlayer((s) => trackById(s.queue[s.index]))

// ----- the two sound surfaces
let audioEl: HTMLAudioElement | null = null
let yt: any = null, ytReady: Promise<any> | null = null
let active: 'audio' | 'youtube' | null = null
const audio = () => {
  if (audioEl) return audioEl
  const a = audioEl = new Audio(); a.preload = 'auto'; a.volume = state.volume; a.setAttribute('playsinline', '')
  a.onplaying = () => onPlaying(); a.onpause = () => { if (!a.ended && active === 'audio') onPaused() }
  a.onended = () => ended(); a.onerror = () => onError('audio'); a.ondurationchange = () => setDuration(state.queue[state.index], a.duration); a.onwaiting = () => set({ status: 'loading' })
  return a
}
/** Mounts YouTube's IFrame player into the dock element. Called early so the first tap can start playback. */
export function warmYouTube(): Promise<any> {
  if (ytReady) return ytReady
  ytReady = new Promise((resolve) => {
    const mount = () => {
      const box = document.getElementById('velora-yt'); if (!box) return void setTimeout(mount, 100)
      const host = document.createElement('div'); box.append(host)
      yt = new (window as any).YT.Player(host, { width: '100%', height: '100%', playerVars: { playsinline: 1, origin: location.origin, rel: 0, modestbranding: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3 },
        events: { onReady: () => { yt.setVolume(Math.round(state.volume * 100)); resolve(yt) },
          onStateChange: (e: any) => { if (active !== 'youtube') return; if (e.data === 1) onPlaying(); else if (e.data === 2) onPaused(); else if (e.data === 0) ended(); else if (e.data === 3) set({ status: 'loading' }) },
          onError: (e: any) => onError('youtube', e.data) } })
    }
    if ((window as any).YT?.Player) return mount()
    const prev = (window as any).onYouTubeIframeAPIReady; (window as any).onYouTubeIframeAPIReady = () => { prev?.(); mount() }
    const sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; document.head.append(sc)
  })
  return ytReady
}

// ----- listening time (for statistics): one second ticks while really playing
let tickT = 0, listened = 0
const ticker = () => { if (state.playing && state.status === 'playing') { addListen(state.queue[state.index], 1000); listened += 1 } }
setInterval(ticker, 1000)

function onPlaying() { clearTimeout(loadTimer); failStreak = 0; clearBad(state.queue[state.index]); const first = state.status !== 'playing'; set({ playing: true, status: 'playing', since: performance.now(), offset: position(), notice: null }); if (first && !countedThis) { countedThis = true; addHistory(state.queue[state.index]) }; syncSession() }
function onPaused() { set({ playing: false, status: 'paused', offset: position() }); syncSession() }
let countedThis = false
// ----- availability: every failure is handled by its code, tries at most one alternative upload of the SAME song, and never loops
const AK = 'velora.play.alt', UK = 'velora.play.unavail', DAY = 864e5
const readMap = <T,>(k: string): Record<string, T & { at: number }> => { try { const m = JSON.parse(localStorage.getItem(k) ?? '{}'); for (const x of Object.keys(m)) if (Date.now() - m[x].at > (k === UK ? 3 * DAY : 30 * DAY)) delete m[x]; return m } catch { return {} } }
const writeMap = (k: string, m: object) => { try { localStorage.setItem(k, JSON.stringify(m)) } catch { /* full */ } }
const altMap = readMap<{ ref: string; title: string }>(AK), badMap = readMap<{ code: number }>(UK)
state = { ...state, bad: Object.keys(badMap) }
const refOf = (t: Track) => altMap[t.id]?.ref ?? t.ref
let failStreak = 0, autoLoad = false, retried = new Set<string>(), loadTimer = 0
const REASON: Record<number, string> = { 2: 'YouTube rejected this video link.', 5: 'YouTube’s player hit an error.', 100: 'This video was removed or is private.', 101: 'The owner doesn’t allow playback outside YouTube.', 150: 'The owner doesn’t allow playback outside YouTube.', 153: 'YouTube blocked playback from this page.', 0: 'This video didn’t start.' }
function markBad(id: string, code: number) { badMap[id] = { code, at: Date.now() }; writeMap(UK, badMap); set({ bad: Object.keys(badMap) }) }
const clearBad = (id: string) => { if (badMap[id]) { delete badMap[id]; writeMap(UK, badMap); set({ bad: Object.keys(badMap) }) } }
export const isUnavailable = (id: string) => !!badMap[id]

/** A different upload of the same song: asked of our own endpoint, which matches title, artist and length and never returns a remix, cover or other song. */
async function findAlternative(t: Track, failedRef: string): Promise<{ ref: string; title: string } | null> {
  try {
    const q = new URLSearchParams({ op: 'alt', title: t.title, artist: t.artist, duration: String(Math.round(t.duration || 0)), exclude: failedRef, region: store().settings.region })
    if (beEnabled) { const j = await be<{ track: { ref: string; title: string } }>('/v1/alternative?' + q); return j?.track ? { ref: j.track.ref, title: j.track.title } : null }
    const r = await fetch('/api/play?' + q); if (!r.ok) return null
    const j = await r.json(); const x = j.items?.[0]; return x ? { ref: x.id, title: x.title } : null
  } catch { return null }
}
export const errorLog: { id: string; code: number; ref: string }[] = []
async function recover(id: string, code: number) {
  const t = trackById(id), failed = refOf(t); errorLog.push({ id, code, ref: failed })
  if (code === 5 && !retried.has(id)) { retried.add(id); set({ status: 'loading' }); (yt?.loadVideoById ?? (() => {}))(failed); armTimer(id); return }   // HTML5 error: one plain retry
  if (code !== 153 && !altMap[id] && t.provider === 'youtube') {
    set({ status: 'loading', notice: null }); toast('Looking for a playable version…')
    const alt = await findAlternative(t, failed)
    if (state.queue[state.index] !== id) return
    if (alt) { altMap[id] = { ...alt, at: Date.now() }; writeMap(AK, altMap); set({ altOf: id }); toast(`Playing another upload of “${t.title}” (same title, artist and length)`); const p = await warmYouTube(); p.loadVideoById(alt.ref); armTimer(id); return }
  }
  fail(id, code)
}
function fail(id: string, code: number) {
  const t = trackById(id); markBad(id, code); failStreak++
  const msg = `“${t.title}” can’t be played here. ${REASON[code] ?? ''} No other version of this exact song was found.`
  set({ playing: false, status: 'error', notice: msg }); toast(msg)
  if (autoLoad && failStreak < 3 && (state.index < state.queue.length - 1 || state.repeat === 'all')) setTimeout(() => next(true), 900)   // queue autoplay moves on, at most 3 in a row
}
function armTimer(id: string) { clearTimeout(loadTimer); loadTimer = window.setTimeout(() => { if (state.queue[state.index] === id && state.status === 'loading') onError('youtube', 0) }, 15000) }
function onError(kind: 'audio' | 'youtube', code?: number) {
  const id = state.queue[state.index]; clearTimeout(loadTimer)
  if (kind === 'youtube') return void recover(id, code ?? 0)
  set({ playing: false, status: 'error', notice: `“${trackById(id).title}” couldn’t be played.` }); toast("This track couldn't be played."); failStreak++
}

// ----- loading a track
async function load(id: string) {
  const t = trackById(id); countedThis = false; clearTimeout(loadTimer); retried.delete(id)
  set({ playing: true, status: 'loading', offset: 0, since: performance.now(), notice: null, altOf: altMap[id] ? id : null })
  if (t.provider === 'youtube') {
    audioEl?.pause(); active = 'youtube'
    const p = await warmYouTube(); if (state.queue[state.index] !== id) return
    p.loadVideoById(refOf(t)); p.setVolume(Math.round(state.volume * 100)); armTimer(id)
  } else if (t.provider === 'audius' || t.provider === 'jamendo' || t.provider === 'itunes' || t.provider === 'local') {
    if (yt?.pauseVideo) yt.pauseVideo(); active = 'audio'
    let src = t.url ?? ''
    if (t.provider !== 'local') {
      // Playback information comes from the backend, which checks that the audio host really serves audio before we try it.
      const info = beEnabled ? await bePlayback(id, store().settings.region) : null
      if (state.queue[state.index] !== id) return
      if (info && info.kind !== 'embed') src = info.url
      else if (t.provider === 'audius') src = `https://api.audius.co/v1/tracks/${t.ref}/stream?app_name=velora_web`   // backend down: same address as before
      else return onError('audio')
    }
    const a = audio(); a.src = src; a.volume = state.volume
    a.play().catch((e) => { if (e.name !== 'AbortError') { set({ playing: false, status: 'paused' }); toast('Tap play to start. Your browser needs a tap first.') } })
  } else return onError('audio')
  setSession(t); window.dispatchEvent(new CustomEvent('velora:track', { detail: id }))
}
const persistQueue = () => update((d) => { d.queue = { ids: state.queue.filter((x) => trackById(x).provider !== 'local'), index: Math.min(state.index, Math.max(0, state.queue.filter((x) => trackById(x).provider !== 'local').length - 1)) } })

export const position = () => {
  if (active === 'audio' && audioEl) return audioEl.currentTime
  if (active === 'youtube' && yt?.getCurrentTime) return yt.getCurrentTime() || 0
  return state.offset
}
let tickValue = 0; const tickLs = new Set<() => void>()
setInterval(() => { if (state.playing || tickValue === 0) { tickValue++; tickLs.forEach((l) => l()) } }, 250)
export function usePosition(): number { useSyncExternalStore((l) => { tickLs.add(l); return () => tickLs.delete(l) }, () => tickValue, () => 0); return position() }

export function play() { if (!state.queue.length) return; if (active === 'youtube') yt?.playVideo?.(); else if (active === 'audio') audioEl?.play().catch(() => {}); else load(state.queue[state.index]) }
export function pause() { if (active === 'youtube') yt?.pauseVideo?.(); else audioEl?.pause() }
export const toggle = () => (state.playing ? pause() : play())
export function seek(sec: number) {
  const d = currentTrack().duration || Infinity, v = Math.max(0, Math.min(d - 0.3, sec))
  if (active === 'youtube') yt?.seekTo?.(v, true); else if (audioEl) audioEl.currentTime = v
  set({ offset: v, since: performance.now() }); tickLs.forEach((l) => l())
}
function go(index: number, auto = false) { autoLoad = auto; if (!auto) failStreak = 0; set({ index }); persistQueue(); load(state.queue[index]) }
export function next(auto = false) {
  const n = state.queue.length; if (!n) return
  if (state.shuffle && n > 1) go((state.index + 1 + Math.floor(Math.random() * (n - 1))) % n, auto)
  else if (state.index + 1 < n) go(state.index + 1, auto)
  else if (state.repeat === 'all') go(0, auto)
  else { pause(); set({ status: 'paused', playing: false }) }
}
export function previous() { if (position() > 3) return seek(0); go(state.index > 0 ? state.index - 1 : state.repeat === 'all' ? state.queue.length - 1 : 0) }
function ended() { if (state.repeat === 'one') { seek(0); play(); return } next(true) }
export const playAt = (index: number) => go(index)
/** Plays a track; its neighbours in the shelf it was tapped from become the queue. */
export function playTrack(id: string) {
  if (!hasTrack(id)) return
  const shelf = HOME_FEED.find((s) => s.items.some((i) => i.track === id))
  const ids = shelf ? [...new Set(shelf.items.map((i) => i.track).filter((x) => hasTrack(x)))] : [id]
  playList(ids.includes(id) ? ids : [id], Math.max(0, ids.indexOf(id)))
}
export function playList(ids: string[], i = 0) { autoLoad = false; failStreak = 0; set({ queue: ids, index: i }); persistQueue(); load(ids[i]) }
export function enqueue(id: string, next = false) { if (!state.queue.length) return playList([id], 0); const q = [...state.queue]; q.splice(next ? state.index + 1 : q.length, 0, id); set({ queue: q }); persistQueue(); toast(next ? 'Plays next' : 'Added to queue') }
export function removeFromQueue(i: number) { const q = [...state.queue]; q.splice(i, 1); set({ queue: q, index: i < state.index ? state.index - 1 : state.index }); persistQueue() }
export const setShuffle = (v: boolean) => { set({ shuffle: v }); update((d) => { d.settings.shuffle = v }) }
export const cycleRepeat = () => { const r: Repeat = state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off'; set({ repeat: r }); update((d) => { d.settings.repeat = r }) }
export function setVolume(v: number) { const x = Math.max(0, Math.min(1, v)); set({ volume: x }); if (audioEl) audioEl.volume = x; yt?.setVolume?.(Math.round(x * 100)); update((d) => { d.settings.volume = x }) }
export const toggleLike = (id: string) => { toggleFav(id); set({ liked: store().favourites }) }
export const setAudio = (_on: boolean) => {}   // the demo's "synthesised audio" switch: not applicable to real playback
export function moveInQueue(from: number, to: number) { const q = [...state.queue]; const [x] = q.splice(from, 1); q.splice(to, 0, x); const cur = state.queue[state.index]; set({ queue: q, index: q.indexOf(cur) }); persistQueue() }
export const isLiked = isFav

// ----- restore the last session's queue (not auto-played)
{
  const q = store().queue; const ids: string[] = []
  for (const id of q.ids) { const m = store().meta[id]; if (m) { upsert(m); ids.push(id) } }
  if (ids.length) state = { ...state, queue: ids, index: Math.min(q.index, ids.length - 1) }
  for (const f of store().favourites) { const m = store().meta[f]; if (m) upsert(m) }
  for (const h of store().history) { const m = store().meta[h.id]; if (m) upsert(m) }
  for (const p of store().playlists) for (const id of p.ids) { const m = store().meta[id]; if (m) upsert(m) }
  bump()
}

// ----- lock-screen controls (Media Session). Real lock-screen playback needs an audio provider: YouTube's embed stops when the screen locks.
function setSession(t: Track) {
  if (!('mediaSession' in navigator)) return
  navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.album, artwork: t.art ? [{ src: t.art, sizes: '512x512' }] : [] })
  const h: Record<string, any> = { play, pause, nexttrack: next, previoustrack: previous, seekto: (d: any) => seek(d.seekTime), seekbackward: () => seek(position() - 10), seekforward: () => seek(position() + 10) }
  for (const [k, f] of Object.entries(h)) try { navigator.mediaSession.setActionHandler(k as any, f) } catch { /* not supported */ }
}
function syncSession() {
  if (!('mediaSession' in navigator)) return
  navigator.mediaSession.playbackState = state.playing ? 'playing' : 'paused'
  const t = currentTrack(), d = t.duration
  if (active === 'audio' && d > 0 && isFinite(d)) try { navigator.mediaSession.setPositionState({ duration: d, position: Math.min(position(), d), playbackRate: 1 }) } catch { /* ignore */ }
}
setInterval(() => { if (active === 'audio' && state.playing) syncSession() }, 5000)
export const providerOfCurrent = () => currentTrack().provider
export const listenedThisSession = () => listened
void tickT
/** Tells YouTube's player the size of the dock it now sits in (it measured the hidden dock at creation). */
export function resizeYouTube() { const box = document.getElementById('velora-yt'); if (!box || !yt?.setSize) return; const r = box.getBoundingClientRect(); if (r.width > 0 && r.height > 0) yt.setSize(Math.round(r.width), Math.round(r.height)) }

// Test hooks (used by the local checks only).
export const debugState = () => state
export function resetRecovery() { for (const k of Object.keys(altMap)) delete altMap[k]; for (const k of Object.keys(badMap)) delete badMap[k]; writeMap(AK, altMap); writeMap(UK, badMap); retried = new Set(); failStreak = 0; errorLog.length = 0; set({ bad: [], notice: null, altOf: null }) }
export const altRefOf = (id: string) => altMap[id]
