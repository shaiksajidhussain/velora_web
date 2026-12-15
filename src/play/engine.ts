import { useSyncExternalStore } from 'react'
// VELORA Web audio engine: HTML5 <audio> for playback, Web Audio for crossfade and the equaliser, Media Session for the lock screen.
// It plays URLs that an authorised audio source gave us. It knows nothing about where a song was discovered.
//
// Two ways to play, chosen per track:
//  - plain:    the <audio> element talks straight to the speakers. Used for every track by default. This is the mode that keeps
//              playing with the screen locked, and iOS only lets the element's own output (not a Web Audio graph) be trusted for that.
//  - enhanced: the element is routed through a Web Audio graph (gain -> 3-band equaliser -> master). Needed for crossfade and the
//              equaliser, because iOS makes element.volume read-only. Only used when the user turns it on AND the audio host sends
//              CORS headers (without them a routed element is silent), and never on a track whose host does not.
export type Pref = { enhanced: boolean; crossfade: number; eq: 'off' | 'bass' | 'vocal' | 'treble' | 'flat-boost' }
const KEY = 'velora.play.engine'
const DEFAULT: Pref = { enhanced: false, crossfade: 0, eq: 'off' }
let pref: Pref = (() => { try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return { ...DEFAULT } } })()
const prefLs = new Set<() => void>()
export const prefs = () => pref
export const setPrefs = (p: Partial<Pref>) => { pref = { ...pref, ...p }; try { localStorage.setItem(KEY, JSON.stringify(pref)) } catch { /* full */ } applyEq(); prefLs.forEach((l) => l()) }
/** React hook: the current preferences, re-rendering when they change. */
export const usePrefs = (): Pref => { useSyncExternalStore(onPrefs, () => JSON.stringify(pref), () => ''); return pref }
export const onPrefs = (l: () => void) => { prefLs.add(l); return () => prefLs.delete(l) }

export const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
/** What this browser can do, for the settings screen and for the tests. */
export const capabilities = () => ({
  webAudio: typeof (window.AudioContext ?? (window as any).webkitAudioContext) === 'function',
  mediaSession: 'mediaSession' in navigator,
  elementVolume: !isIOS(),   // iOS ignores audio.volume, so plain mode cannot fade there
  gapless: true,             // the next song is buffered on its own element and started the moment this one ends
})

export type Deck = { id: string; el: HTMLAudioElement; routed: boolean; gain?: GainNode; node?: MediaElementAudioSourceNode; url: string; kind: 'full' | 'preview' | 'local' }

let ctx: AudioContext | null = null, master: GainNode | null = null, bands: BiquadFilterNode[] = [], meter: AnalyserNode | null = null
function graph() {
  if (ctx) return ctx
  const C = window.AudioContext ?? (window as any).webkitAudioContext; if (!C) return null
  ctx = new C(); master = ctx.createGain()
  bands = [['lowshelf', 120], ['peaking', 1000], ['highshelf', 6000]].map(([type, f]) => { const b = ctx!.createBiquadFilter(); b.type = type as BiquadFilterType; b.frequency.value = f as number; b.Q.value = 0.9; return b })
  bands[0].connect(bands[1]); bands[1].connect(bands[2]); bands[2].connect(master).connect(ctx.destination); meter = ctx.createAnalyser(); meter.fftSize = 1024; master.connect(meter); applyEq(); return ctx
}
const EQ: Record<Pref['eq'], [number, number, number]> = { off: [0, 0, 0], bass: [7, 0, -1], vocal: [-2, 4, 2], treble: [-1, 0, 6], 'flat-boost': [3, 1, 3] }
function applyEq() { if (bands.length) bands.forEach((b, i) => (b.gain.value = EQ[pref.eq][i])) }
let vol = 1
export function setMasterVolume(v: number) { vol = v; if (master && ctx) master.gain.setTargetAtTime(v, ctx.currentTime, 0.02) }

/** Creates a deck for a URL. The element starts buffering straight away (this is what makes the next song gapless). */
export function createDeck(id: string, url: string, o: { cors: boolean; kind: Deck['kind'] }): Deck {
  const el = new Audio(); el.preload = 'auto'; el.setAttribute('playsinline', '')
  const enhanced = pref.enhanced && o.cors && capabilities().webAudio
  const d: Deck = { id, el, routed: false, url, kind: o.kind }
  if (enhanced) {
    const c = graph()
    if (c) { el.crossOrigin = 'anonymous'; d.node = c.createMediaElementSource(el); d.gain = c.createGain(); d.node.connect(d.gain); d.gain.connect(bands[0]); d.routed = true; master!.gain.value = vol; d.gain.gain.value = 1 }
  }
  if (!d.routed) el.volume = vol
  el.src = url; return d
}
export async function wake() { if (ctx && ctx.state !== 'running') try { await ctx.resume() } catch { /* needs a tap */ } }
export function deckVolume(d: Deck, v: number) { if (d.routed && d.gain && ctx) d.gain.gain.setTargetAtTime(v, ctx.currentTime, 0.015); else if (!isIOS()) d.el.volume = Math.max(0, Math.min(1, v * vol)) }
/** Fades `from` out and `to` in over `secs`. Returns false (and does a plain switch) where fading is impossible. */
export function crossfade(from: Deck | null, to: Deck, secs: number): boolean {
  const can = secs > 0 && ((to.routed && (!from || from.routed)) || !isIOS())
  if (!can) { from?.el.pause(); deckVolume(to, 1); return false }
  const t = ctx?.currentTime ?? 0
  if (to.routed && to.gain && ctx) { to.gain.gain.setValueAtTime(0, t); to.gain.gain.linearRampToValueAtTime(1, t + secs) } else { to.el.volume = 0 }
  if (from?.routed && from.gain && ctx) { from.gain.gain.setValueAtTime(from.gain.gain.value, t); from.gain.gain.linearRampToValueAtTime(0, t + secs) }
  if (!to.routed || !from?.routed) { const t0 = performance.now(), v0 = from?.el.volume ?? 1; const step = () => { const k = Math.min(1, (performance.now() - t0) / (secs * 1000)); to.el.volume = k * vol; if (from && !from.routed) from.el.volume = v0 * (1 - k); if (k < 1) requestAnimationFrame(step) }; step() }
  setTimeout(() => from?.el.pause(), secs * 1000 + 80)
  return true
}
export function dispose(d: Deck | null) { if (!d) return; try { d.el.pause(); d.el.removeAttribute('src'); d.el.load(); d.node?.disconnect(); d.gain?.disconnect() } catch { /* already gone */ } }
export const engineState = () => ({ ctx: ctx?.state ?? 'none', eq: pref.eq })
/** Loudness (0..1) of what the Web Audio graph is playing right now. 0 in plain mode (no graph) and for silence. Used to prove sound really comes out. */
export function level(): number { if (!meter) return 0; const b = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(b); let s = 0; for (const x of b) s += x * x; return Math.sqrt(s / b.length) }
