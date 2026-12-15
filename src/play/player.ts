// Real replacement for src/engine/player.ts: the same exports (usePlayer, play, pause, seek, next, ...), but the sound is real.
//  - Every song plays as audio only, through the VELORA engine (engine.ts): <audio> + Web Audio + Media Session.
//  - Discovery names a song; velora_be first finds verified full-length audio for that exact recording, then an exact YouTube fallback.
//  - A 30-second preview is a separate, explicitly invoked action. It is never queued, prefetched or started automatically.
//  - YouTube songs play in YouTube's own visible player; it is never hidden.
import { useSyncExternalStore } from 'react'
import { trackById, hasTrack, upsert, setDuration, bump, HOME_FEED, type Track } from './content'
import { addHistory, addListen, get as store, isFav, toggleFav, update } from './store'
import { toast } from './ui'
import { be, beEnabled, bePlayback, beResolve } from './be'
import * as E from './engine'

export type Repeat = 'off' | 'all' | 'one'
type State = { queue: string[]; index: number; playing: boolean; offset: number; since: number; shuffle: boolean; repeat: Repeat; volume: number; liked: string[]; audio: boolean; status: 'idle' | 'loading' | 'playing' | 'paused' | 'error'; bad: string[]; good: string[]; notice: string | null; altOf: string | null; via: 'audio' | 'embed' | null; source: string | null; preview: boolean; buffering: boolean }
const s0 = store()
let state: State = { queue: [], index: 0, playing: false, offset: 0, since: 0, shuffle: s0.settings.shuffle, repeat: s0.settings.repeat, volume: s0.settings.volume, liked: s0.favourites, audio: true, status: 'idle', bad: [], good: [], notice: null, altOf: null, via: null, source: null, preview: false, buffering: false }
const ls = new Set<() => void>()
const emit = () => ls.forEach((l) => l())
const set = (p: Partial<State>) => { state = { ...state, ...p }; emit() }
const subscribe = (l: () => void) => { ls.add(l); return () => ls.delete(l) }
export function usePlayer<T>(sel: (s: State) => T): T { const g = () => sel(state); return useSyncExternalStore(subscribe, g, g) }
export const currentTrack = (): Track => trackById(state.queue[state.index])
export const useCurrentTrack = () => usePlayer((s) => trackById(s.queue[s.index]))

// ----- the two sound surfaces
let cur: E.Deck | null = null, spare: E.Deck | null = null, fading: E.Deck | null = null
let yt: any = null, ytReady: Promise<any> | null = null
let active: 'audio' | 'youtube' | null = null
const heard = new Map<E.Deck, number>(), expiry = new WeakMap<E.Deck, number>()   // decks playing a signed link: when it stops working
function wire(d: E.Deck) {
  const a = d.el, mine = () => cur === d
  a.onplaying = () => { if (mine()) onPlaying() }
  a.onpause = () => { if (mine() && !a.ended && active === 'audio') onPaused() }
  a.onended = () => { if (mine()) ended() }
  a.onerror = () => { if (mine()) stall(d, 'error') }
  a.onstalled = () => { if (mine() && state.playing) armStall(d) }
  a.onwaiting = () => { if (mine()) { set({ buffering: true }); armStall(d) } }
  a.oncanplay = () => { if (mine()) { clearTimeout(stallT); set({ buffering: false }) } }
  a.ondurationchange = () => { if (mine() && isFinite(a.duration)) setDuration(d.id, a.duration) }
  a.ontimeupdate = () => { if (!mine()) return; heard.set(d, a.currentTime); crossfadeCheck(d) }
}
/** Mounts YouTube's IFrame player into the dock element. Called early so the first tap can start playback. */
export function warmYouTube(): Promise<any> {
  if (ytReady) return ytReady
  ytReady = new Promise((resolve) => {
    const mount = () => {
      const box = document.getElementById('velora-yt'); if (!box) return void setTimeout(mount, 100)
      const host = document.createElement('div'); box.append(host)
      yt = new (window as any).YT.Player(host, { width: '100%', height: '100%', playerVars: { playsinline: 1, origin: location.origin, rel: 0, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3 },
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
// ----- availability: every failure is handled by its code, tries a finite list of exact alternatives of the SAME recording, and never loops
const AK = 'velora.play.alt', UK = 'velora.play.unavail', DAY = 864e5
const readMap = <T,>(k: string): Record<string, T & { at: number }> => { try { const m = JSON.parse(localStorage.getItem(k) ?? '{}'); for (const x of Object.keys(m)) if (Date.now() - m[x].at > (k === UK ? 3 * DAY : 30 * DAY)) delete m[x]; return m } catch { return {} } }
const writeMap = (k: string, m: object) => { try { localStorage.setItem(k, JSON.stringify(m)) } catch { /* full */ } }
const altMap = readMap<{ ref: string; title: string }>(AK), badMap = readMap<{ code: number }>(UK)
state = { ...state, bad: Object.keys(badMap) }
let activeEmbedRef: string | null = null
const refOf = (t: Track) => active === 'youtube' && activeEmbedRef ? activeEmbedRef : altMap[t.id]?.ref ?? t.ref
let failStreak = 0, autoLoad = false, retried = new Set<string>(), loadTimer = 0
const REASON: Record<number, string> = { 2: 'YouTube rejected this video link.', 5: 'YouTube’s player hit an error.', 100: 'This video was removed or is private.', 101: 'The owner doesn’t allow playback outside YouTube.', 150: 'The owner doesn’t allow playback outside YouTube.', 153: 'YouTube blocked playback from this page.', 0: 'This video didn’t start.' }
function markBad(id: string, code: number) { badMap[id] = { code, at: Date.now() }; writeMap(UK, badMap); set({ bad: Object.keys(badMap) }) }
const clearBad = (id: string) => { if (badMap[id]) { delete badMap[id]; writeMap(UK, badMap); set({ bad: Object.keys(badMap) }) } }
export const isUnavailable = (id: string) => !!badMap[id]

/** A different upload of the same song: asked of our own endpoint, which matches title, artist and length and never returns a remix, cover or other song. */
type Alternative = { ref: string; title: string }
const altQueues = new Map<string, Alternative[]>(), attempted = new Map<string, Set<string>>()
async function findAlternatives(t: Track, exclude: string[]): Promise<Alternative[]> {
  try {
    const q = new URLSearchParams({ op: 'alt', title: t.title, artist: t.artist, duration: String(Math.round(t.duration || 0)), exclude: exclude.join(','), limit: '6', region: store().settings.region })
    if (beEnabled) { const j = await be<{ tracks: Alternative[] }>('/v1/alternatives?' + q); return j?.tracks ?? [] }
    const r = await fetch('/api/play?' + q); if (!r.ok) return []
    const j = await r.json(); return (j.items ?? []).map((x: any) => ({ ref: x.id, title: x.title })).slice(0, 1)
  } catch { return [] }
}
export const errorLog: { id: string; code: number; ref: string }[] = []
async function recover(id: string, code: number) {
  const t = trackById(id), failed = refOf(t); errorLog.push({ id, code, ref: failed })
  const retryKey = id + ':' + failed
  if (code === 5 && !retried.has(retryKey)) { retried.add(retryKey); set({ status: 'loading' }); (yt?.loadVideoById ?? (() => {}))(failed); armTimer(id); return }
  const seen = attempted.get(id) ?? new Set<string>(); attempted.set(id, seen); seen.add(failed)
  set({ status: 'loading', notice: null }); toast('Checking other exact official recordings…')
  let q = (altQueues.get(id) ?? []).filter((x) => !seen.has(x.ref))
  if (!q.length) { q = await findAlternatives(t, [...seen]); altQueues.set(id, q) }
  if (state.queue[state.index] !== id) return
  const alt = q.shift(); altQueues.set(id, q)
  if (alt) {
    seen.add(alt.ref); activeEmbedRef = alt.ref; altMap[id] = { ...alt, at: Date.now() }; writeMap(AK, altMap); set({ altOf: id })
    toast(`Trying another official recording of “${t.title}”`); const p = await warmYouTube(); p.loadVideoById(alt.ref); armTimer(id); return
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
  if (kind === 'audio') return void (cur && stall(cur, 'error'))
  const id = state.queue[state.index]; clearTimeout(loadTimer)
  if (kind === 'youtube') return void recover(id, code ?? 0)
  set({ playing: false, status: 'error', notice: `“${trackById(id).title}” couldn’t be played.` }); toast("This track couldn't be played."); failStreak++
}

// ----- finding authorised audio for a track (never a stand-in: exact recording or nothing)
type Found = { url: string; cors: boolean; kind: 'full' | 'preview' | 'local'; label: string; /** signed links stop working at this time (epoch ms) */ expiresAt?: number } | { embed: string } | { none: string }
const found = new Map<string, Promise<Found>>(), lapse = new Map<string, number>()
function findAudio(id: string): Promise<Found> {
  const fk = id
  const hit = found.get(fk), ex = lapse.get(fk); if (hit && !(ex && ex < Date.now() + 2500)) return hit   // a signed link that is about to stop working is asked for again
  const t = trackById(id), region = store().settings.region
  const p: Promise<Found> = (async () => {
    if (t.provider === 'local') return { url: t.url ?? '', cors: false, kind: 'local', label: 'This device' }
    if (t.provider === 'audius' || t.provider === 'jamendo') {
      const info = beEnabled ? await bePlayback(id, region) : null
      if (info?.kind === 'audio') return { url: info.url, cors: !!info.cors, kind: 'full', label: t.provider === 'jamendo' ? 'Jamendo' : 'Audius', expiresAt: info.expiresInSec ? Date.now() + info.expiresInSec * 1000 : undefined }
      if (t.provider === 'audius') return { url: `https://api.audius.co/v1/tracks/${t.ref}/stream?app_name=velora_web`, cors: false, kind: 'full', label: 'Audius' }
      return { none: 'The audio service is not reachable right now.' }
    }
    // A song discovered on YouTube Music or JioSaavn: ask for the same recording from an audio source (and, for JioSaavn, the exact YouTube video).
    const jio = t.provider === 'jiosaavn', wantEmbed = jio
    const r = beEnabled ? await beResolve(t, region, wantEmbed) : null
    if (!r) return { none: 'The VELORA audio service is not reachable. Check your connection.' }
    if (r.full) return { url: r.full.url, cors: r.full.cors, kind: 'full', label: r.full.label, expiresAt: r.full.expiresAt }
    if (wantEmbed && r.embed) return { embed: r.embed.videoId }
    return { none: r.preview ? 'Full-length playback is unavailable. A 30-second preview is available only from the labelled Preview button.' : jio ? 'No permitted full-length audio or exact YouTube version was found for this song.' : 'No permitted full-length audio exists for this exact recording yet.' }
  })()
  found.set(fk, p); p.then((f) => { if ('none' in f || 'embed' in f) setTimeout(() => found.delete(fk), 60e3); else if (f.expiresAt) lapse.set(fk, f.expiresAt) }); return p
}
const forget = (id: string) => { found.delete(id); lapse.delete(id) }

async function findPreview(id: string): Promise<Found> {
  const t = trackById(id), region = store().settings.region
  if (t.provider === 'itunes') {
    const info = beEnabled ? await bePlayback(id, region) : null
    if (info?.kind === 'preview') return { url: info.url, cors: !!info.cors, kind: 'preview', label: 'Apple preview' }
  }
  const c = (beEnabled ? await beResolve(t, region, false) : null)?.preview
  return c ? { url: c.url, cors: c.cors, kind: 'preview', label: c.label, expiresAt: c.expiresAt } : { none: 'No preview is available for this exact recording.' }
}

// ----- loading a track
let loadSeq = 0
async function load(id: string, o: { fade?: number; at?: number; preview?: boolean } = {}) {
  const t = trackById(id), seq = ++loadSeq; countedThis = false; clearTimeout(loadTimer); clearTimeout(stallT); retried.delete(id); tries = 0
  set({ playing: true, status: 'loading', offset: o.at ?? 0, since: performance.now(), notice: null, altOf: altMap[id] ? id : null, buffering: false, preview: false })
  if (!o.preview && t.provider === 'youtube') return loadEmbed(id, t)
  const f = await (o.preview ? findPreview(id) : findAudio(id)); if (seq !== loadSeq) return
  if ('embed' in f) return loadEmbed(id, t, f.embed)
  if ('none' in f) {
    if (!o.preview && t.provider === 'youtube') return loadEmbed(id, t)
    stopAll(); set({ playing: false, status: 'error', via: null, source: null, notice: f.none + (t.provider === 'youtube' ? ' VELORA only plays audio it is allowed to, and will not swap in a cover or a different version.' : ''), bad: o.preview ? state.bad : [...new Set([...state.bad, id])], good: state.good.filter((x) => x !== id) }); return
  }
  if (yt?.pauseVideo) yt.pauseVideo()
  active = 'audio'
  const prev = cur
  const reuse = spare && spare.id === id && spare.url === f.url ? spare : null; if (reuse) spare = null
  const d = reuse ?? E.createDeck(id, f.url, { cors: f.cors, kind: f.kind }); if (f.expiresAt) expiry.set(d, f.expiresAt); wire(d); cur = d
  if (o.at) d.el.currentTime = o.at
  const fade = o.fade && prev ? o.fade : 0
  await E.wake()
  if (fading && fading !== prev) E.dispose(fading)
  if (prev && fade && E.crossfade(prev, d, fade)) { fading = prev; const gone = prev; setTimeout(() => { if (fading === gone) fading = null; if (cur !== gone) E.dispose(gone) }, fade * 1000 + 300) } else if (prev) { prev.el.onpause = null; prev.el.onended = null; E.dispose(prev) }
  set({ via: 'audio', source: f.label, preview: f.kind === 'preview', good: f.kind === 'preview' ? state.good : [...new Set([...state.good, id])], bad: f.kind === 'preview' ? state.bad : state.bad.filter((x) => x !== id) })
  if (f.kind === 'preview') toast('Preview · 30 seconds. Previews never start automatically.')
  d.el.play().catch((e) => { if (e.name !== 'AbortError' && seq === loadSeq) { set({ playing: false, status: 'paused' }); toast('Tap play to start. Your browser needs a tap first.') } })
  armTimer(id); setSession(t); window.dispatchEvent(new CustomEvent('velora:track', { detail: id }))
  prefetch()
}
/** The explicit opt-in: YouTube's own visible player. Not audio-only, no background play, never hidden. */
async function loadEmbed(id: string, t: Track, videoId?: string) {
  stopAll(); active = 'youtube'; activeEmbedRef = videoId ?? refOf(t); attempted.set(id, new Set()); altQueues.delete(id); set({ via: 'embed', source: 'YouTube player · full length', preview: false, good: [...new Set([...state.good, id])], bad: state.bad.filter((x) => x !== id) })
  const p = await warmYouTube(); if (state.queue[state.index] !== id) return
  p.loadVideoById(activeEmbedRef); p.setVolume(Math.round(state.volume * 100)); armTimer(id); setSession(t); window.dispatchEvent(new CustomEvent('velora:track', { detail: id }))
}
function stopAll() { for (const d of [cur, fading]) if (d) { d.el.onpause = null; E.dispose(d) }; cur = fading = null; if (yt?.pauseVideo) yt.pauseVideo(); activeEmbedRef = null }

// ----- gapless: the next song is found and buffered on its own element while this one plays, then started the instant this one ends
let planned: { from: number; to: number } | null = null
function peekNext(): number {
  const n = state.queue.length; if (n < 2 && state.repeat !== 'all') return -1
  if (state.repeat === 'one') return state.index
  if (planned && planned.from === state.index && planned.to < n) return planned.to
  let to = -1
  if (state.shuffle && n > 1) to = (state.index + 1 + Math.floor(Math.random() * (n - 1))) % n
  else if (state.index + 1 < n) to = state.index + 1
  else if (state.repeat === 'all') to = 0
  planned = to < 0 ? null : { from: state.index, to }; return to
}
async function prefetch() {
  const i = peekNext(); if (i < 0 || state.repeat === 'one') return
  const id = state.queue[i]; if (!id || (spare && spare.id === id)) return
  const f = await findAudio(id); if ('none' in f || 'embed' in f || peekNext() !== i) return
  if (f.expiresAt) { forget(id); return }   // same reason: a link minted now would be dead when the song starts
  if (spare && spare.id !== id) { E.dispose(spare); spare = null }
  if (!spare) spare = E.createDeck(id, f.url, { cors: f.cors, kind: f.kind })
}
let fadedFor = ''
function crossfadeCheck(d: E.Deck) {
  const x = E.prefs().crossfade; if (!x || state.repeat === 'one' || !isFinite(d.el.duration) || d.el.duration < x * 3) return
  if (d.el.duration - d.el.currentTime > x || fadedFor === d.id + state.index) return
  const i = peekNext(); if (i < 0 || (i === 0 && state.repeat !== 'all' && state.index + 1 >= state.queue.length)) return
  fadedFor = d.id + state.index; autoLoad = true; set({ index: i }); persistQueue(); load(state.queue[i], { fade: x })
}

// ----- recovery: a dropped connection or a stalled stream resumes from where it was, then re-resolves, then gives up politely
let tries = 0, stallT = 0
function armStall(d: E.Deck) { clearTimeout(stallT); stallT = window.setTimeout(() => { if (cur === d && state.playing && (d.el.readyState < 3 || d.el.paused)) stall(d, 'stall') }, 10000) }
async function stall(d: E.Deck, why: 'error' | 'stall') {
  if (cur !== d) return
  const id = d.id, at = d.el.currentTime || heard.get(d) || 0
  if (!navigator.onLine) { clearTimeout(stallT); set({ status: 'loading', buffering: true, notice: 'You are offline. Playback will resume when you are back online.' }); return }
  if (tries >= 3) { forget(id); if (tries === 3) { tries++; set({ buffering: false }); return void load(id, { at }) }
    set({ playing: false, status: 'error', buffering: false, notice: `“${trackById(id).title}” couldn’t be played.` }); toast("This track couldn't be played."); failStreak++; return }
  if (expiry.has(d)) { tries++; forget(id); set({ buffering: true, status: 'loading', notice: null }); return void load(id, { at }).then(() => { tries = Math.min(tries, 3) }) }   // an expired signed link: a fresh one, then carry on from the same second
  tries++; set({ buffering: true, status: 'loading', notice: null }); const wait = 400 * 2 ** tries
  setTimeout(() => { if (cur !== d) return; d.el.src = d.url; d.el.currentTime = at; d.el.load(); d.el.currentTime = at; d.el.play().catch(() => {}) }, wait); void why
}
// A signed link that has run out while the song plays on from its buffer: when the buffer is nearly used up (the browser would ask the dead link for more), swap in a fresh link at the same second.
setInterval(() => {
  const d = cur; if (!d || active !== 'audio' || !state.playing) return
  const exp = expiry.get(d); if (!exp || Date.now() < exp) return
  const el = d.el, b = el.buffered; let end = 0; for (let k = 0; k < b.length; k++) if (el.currentTime >= b.start(k) - 0.3 && el.currentTime <= b.end(k)) end = b.end(k)
  if (isFinite(el.duration) && end < el.duration - 1 && end - el.currentTime < 4) { forget(d.id); expiry.delete(d); void load(d.id, { at: el.currentTime }) }
}, 1500)
addEventListener('online', () => { if (cur && state.playing && state.status !== 'playing') { tries = 0; set({ notice: null }); stall(cur, 'stall') } })

const persistQueue = () => update((d) => { d.queue = { ids: state.queue.filter((x) => trackById(x).provider !== 'local'), index: Math.min(state.index, Math.max(0, state.queue.filter((x) => trackById(x).provider !== 'local').length - 1)) } })

export const position = () => {
  if (active === 'audio' && cur) return cur.el.currentTime
  if (active === 'youtube' && yt?.getCurrentTime) return yt.getCurrentTime() || 0
  return state.offset
}
let tickValue = 0; const tickLs = new Set<() => void>()
setInterval(() => { if (state.playing || tickValue === 0) { tickValue++; tickLs.forEach((l) => l()) } }, 250)
export function usePosition(): number { useSyncExternalStore((l) => { tickLs.add(l); return () => tickLs.delete(l) }, () => tickValue, () => 0); return position() }

export function play() { if (!state.queue.length) return; if (active === 'youtube') yt?.playVideo?.(); else if (active === 'audio') { E.wake(); cur?.el.play().catch(() => {}) } else load(state.queue[state.index]) }
export function pause() { if (active === 'youtube') yt?.pauseVideo?.(); else cur?.el.pause() }
export const toggle = () => (state.playing ? pause() : play())
export function seek(sec: number) {
  const d = currentTrack().duration || Infinity, v = Math.max(0, Math.min(d - 0.3, sec))
  if (active === 'youtube') yt?.seekTo?.(v, true)
  else if (cur) {
    const exp = expiry.get(cur), b = cur.el.buffered; let inBuf = false; for (let k = 0; k < b.length; k++) if (v >= b.start(k) && v <= b.end(k) - 0.5) inBuf = true
    // Signed link already dead and the target is not downloaded yet: the browser's request would be refused, so ask for a fresh link first.
    if (exp && Date.now() > exp - 500 && !inBuf) { forget(cur.id); void load(cur.id, { at: v }); return }
    cur.el.currentTime = v
  }
  set({ offset: v, since: performance.now() }); tickLs.forEach((l) => l())
}
function go(index: number, auto = false) { autoLoad = auto; if (!auto) failStreak = 0; set({ index }); persistQueue(); load(state.queue[index]) }
export function next(auto = false) {
  const n = state.queue.length; if (!n) return
  const i = state.repeat === 'one' ? -1 : peekNext()
  if (i >= 0) go(i, auto)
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
/** Previews are never automatic. Only explicitly labelled Preview controls call this entry point. */
export function playPreview(id: string) {
  if (!hasTrack(id)) return
  autoLoad = false; failStreak = 0
  const i = state.queue.indexOf(id); if (i >= 0) set({ index: i }); else set({ queue: [id], index: 0 })
  persistQueue(); void load(id, { preview: true })
}
export function playList(ids: string[], i = 0) { autoLoad = false; failStreak = 0; set({ queue: ids, index: i }); persistQueue(); load(ids[i]) }
export function enqueue(id: string, next = false) { if (!state.queue.length) return playList([id], 0); const q = [...state.queue]; q.splice(next ? state.index + 1 : q.length, 0, id); set({ queue: q }); persistQueue(); toast(next ? 'Plays next' : 'Added to queue') }
export function removeFromQueue(i: number) { const q = [...state.queue]; q.splice(i, 1); set({ queue: q, index: i < state.index ? state.index - 1 : state.index }); persistQueue() }
export const setShuffle = (v: boolean) => { set({ shuffle: v }); update((d) => { d.settings.shuffle = v }) }
export const cycleRepeat = () => { const r: Repeat = state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off'; set({ repeat: r }); update((d) => { d.settings.repeat = r }) }
export function setVolume(v: number) { const x = Math.max(0, Math.min(1, v)); set({ volume: x }); E.setMasterVolume(x); if (cur && !cur.routed) E.deckVolume(cur, 1); yt?.setVolume?.(Math.round(x * 100)); update((d) => { d.settings.volume = x }) }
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
export const engineDebug = () => ({ via: state.via, source: state.source, preview: state.preview, routed: !!cur?.routed, hasSpare: spare?.id ?? null, ...E.engineState() })
export const listenedThisSession = () => listened
void tickT
/** Tells YouTube's player the size of the dock it now sits in (it measured the hidden dock at creation). */
export function resizeYouTube() { const box = document.getElementById('velora-yt'); if (!box || !yt?.setSize) return; const r = box.getBoundingClientRect(); if (r.width > 0 && r.height > 0) yt.setSize(Math.round(r.width), Math.round(r.height)) }

// Test hooks (used by the local checks only).
export const debugState = () => state
export const __deck = () => cur
export function resetRecovery() { for (const k of Object.keys(altMap)) delete altMap[k]; for (const k of Object.keys(badMap)) delete badMap[k]; writeMap(AK, altMap); writeMap(UK, badMap); retried = new Set(); failStreak = 0; errorLog.length = 0; set({ bad: [], notice: null, altOf: null }) }
export const altRefOf = (id: string) => altMap[id]
