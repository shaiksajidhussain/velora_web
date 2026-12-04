// The demonstration player: one shared queue for every preview, so compared phones show the same song.
// Audio is synthesised in the browser (Web Audio) from each demo track's key and tempo: an
// original, simulated stand-in for a recording. Nothing streams and no account is touched.
import { useSyncExternalStore } from 'react'
import { TRACKS, trackById } from '../demo/content'

export type Repeat = 'off' | 'all' | 'one'
type State = {
  queue: string[]; index: number; playing: boolean
  /** Position when `since` was taken; while playing, position = offset + (now - since). */
  offset: number; since: number
  shuffle: boolean; repeat: Repeat; volume: number; liked: string[]; audio: boolean
}

let state: State = {
  queue: TRACKS.map((t) => t.id), index: 0, playing: false, offset: 64, since: 0,
  shuffle: false, repeat: 'off', volume: 0.7, liked: ['t1', 't9'], audio: true,
}
const ls = new Set<() => void>()
const emit = () => ls.forEach((l) => l())
const set = (p: Partial<State>) => { state = { ...state, ...p }; emit() }
const subscribe = (l: () => void) => { ls.add(l); return () => ls.delete(l) }

export const position = () => {
  const d = trackById(state.queue[state.index]).duration
  return Math.min(d, state.playing ? state.offset + (performance.now() - state.since) / 1000 : state.offset)
}

export function usePlayer<T>(sel: (s: State) => T): T {
  const get = () => sel(state)
  return useSyncExternalStore(subscribe, get, get)
}
export const currentTrack = () => trackById(state.queue[state.index])
export const useCurrentTrack = () => usePlayer((s) => trackById(s.queue[s.index]))

// A quarter-second clock, running only while playing: progress bars ease between ticks with CSS.
const tickLs = new Set<() => void>()
let tickTimer = 0
let tickValue = 0
function startTicker() {
  if (tickTimer) return
  tickTimer = window.setInterval(() => {
    tickValue++
    const t = currentTrack()
    if (position() >= t.duration - 0.05) ended()
    tickLs.forEach((l) => l())
  }, 250)
}
function stopTicker() { clearInterval(tickTimer); tickTimer = 0; tickValue++; tickLs.forEach((l) => l()) }
/** The playback position, refreshed four times a second while playing. */
export function usePosition(): number {
  useSyncExternalStore((l) => { tickLs.add(l); const u = subscribe(l); return () => { tickLs.delete(l); u() } }, () => tickValue, () => 0)
  return position()
}

export function play() {
  if (state.playing) return
  set({ playing: true, since: performance.now() })
  startTicker()
  if (state.audio) synth.start()
}
export function pause() {
  if (!state.playing) return
  set({ playing: false, offset: position() })
  stopTicker()
  synth.stop()
}
export const toggle = () => (state.playing ? pause() : play())
export function seek(seconds: number) {
  const d = currentTrack().duration
  set({ offset: Math.max(0, Math.min(d - 0.5, seconds)), since: performance.now() })
  synth.resync()
  tickLs.forEach((l) => l())
}
function go(index: number) {
  set({ index, offset: 0, since: performance.now() })
  synth.resync()
  tickLs.forEach((l) => l())
}
export function next() {
  const n = state.queue.length
  go(state.shuffle ? (state.index + 1 + Math.floor(Math.random() * (n - 1))) % n : (state.index + 1) % n)
}
export function previous() {
  if (position() > 3) return seek(0)
  go((state.index - 1 + state.queue.length) % state.queue.length)
}
function ended() {
  if (state.repeat === 'one') return seek(0)
  if (state.repeat === 'off' && state.index === state.queue.length - 1 && !state.shuffle) { pause(); return seek(0) }
  next()
}
export const playAt = (index: number) => { go(index); play() }
export function playTrack(id: string) {
  const i = state.queue.indexOf(id)
  playAt(i >= 0 ? i : 0)
}
export const setShuffle = (v: boolean) => set({ shuffle: v })
export const cycleRepeat = () => set({ repeat: state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off' })
export function setVolume(v: number) { set({ volume: Math.max(0, Math.min(1, v)) }); synth.volume(state.volume) }
export const toggleLike = (id: string) => set({ liked: state.liked.includes(id) ? state.liked.filter((x) => x !== id) : [...state.liked, id] })
export function setAudio(on: boolean) {
  set({ audio: on })
  if (!on) synth.stop()
  else if (state.playing) synth.start()
}
export function moveInQueue(from: number, to: number) {
  const q = [...state.queue]
  const [x] = q.splice(from, 1)
  q.splice(to, 0, x)
  const cur = state.queue[state.index]
  set({ queue: q, index: q.indexOf(cur) })
}

// MARK: The synthesised stand-in

const synth = (() => {
  let ctx: AudioContext | null = null
  let master: GainNode | null = null
  let timer = 0
  let scheduledUntil = 0 // in song seconds
  const LOOK = 0.35

  const freq = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

  function note(at: number, midi: number, dur: number, type: OscillatorType, gain: number, cutoff = 2400) {
    if (!ctx || !master) return
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter()
    o.type = type
    o.frequency.value = freq(midi)
    f.type = 'lowpass'
    f.frequency.value = cutoff
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(gain, at + Math.min(0.04, dur / 4))
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    o.connect(f).connect(g).connect(master)
    o.start(at)
    o.stop(at + dur + 0.05)
  }

  function kick(at: number) {
    if (!ctx || !master) return
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.setValueAtTime(120, at)
    o.frequency.exponentialRampToValueAtTime(42, at + 0.18)
    g.gain.setValueAtTime(0.5, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3)
    o.connect(g).connect(master)
    o.start(at)
    o.stop(at + 0.32)
  }

  function schedule() {
    if (!ctx) return
    const tr = currentTrack()
    const pos = position()
    if (scheduledUntil < pos) scheduledUntil = pos
    const end = pos + LOOK
    const beat = 60 / tr.bpm, eighth = beat / 2
    const prog = tr.minor ? [0, 8, 3, 10] : [0, 7, 9, 5]
    const third = tr.minor ? 3 : 4
    const arp = [0, third, 7, 12, 7, third, 0, -5]
    let k = Math.ceil(scheduledUntil / eighth - 1e-6)
    for (; k * eighth < end; k++) {
      const songT = k * eighth
      const at = ctx.currentTime + (songT - pos)
      if (at < ctx.currentTime) continue
      const bar = Math.floor(k / 8), step = k % 8
      const chord = tr.root + prog[bar % 4]
      if (step === 0 && bar % 2 === 0) {
        for (const iv of [0, third, 7]) note(at, chord + iv - 12, beat * 8, 'triangle', 0.05, 900)
      }
      note(at, chord + arp[(step + bar) % 8] + 12, eighth * 1.6, 'sine', step % 2 ? 0.045 : 0.07)
      if (step === 0 || step === 4) kick(at)
      if (step === 0) note(at, chord - 24, beat * 3.5, 'sine', 0.12, 400)
    }
    scheduledUntil = end
  }

  return {
    start() {
      ctx ??= new AudioContext()
      if (!master) {
        master = ctx.createGain()
        master.connect(ctx.destination)
      }
      master.gain.value = state.volume * 0.5
      void ctx.resume()
      scheduledUntil = position()
      clearInterval(timer)
      timer = window.setInterval(schedule, 100)
      schedule()
    },
    stop() {
      clearInterval(timer)
      timer = 0
      if (ctx && master) {
        // A short fade, then silence: notes already scheduled are cut off.
        const old = master
        old.gain.setTargetAtTime(0, ctx.currentTime, 0.03)
        setTimeout(() => old.disconnect(), 200)
        master = null
      }
    },
    resync() {
      if (!timer) return
      this.stop()
      this.start()
    },
    volume(v: number) { if (master && ctx) master.gain.setTargetAtTime(v * 0.5, ctx.currentTime, 0.05) },
  }
})()
