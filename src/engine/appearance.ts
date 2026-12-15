// The one web appearance engine: the state every preview draws from, its resolution into
// colours (AppearanceTheme.resolve), and the store that holds it.
import { useSyncExternalStore } from 'react'
import {
  type AppBackground, type ArtworkPresentation, type ControlDensity, type ControlStyle, type CustomTheme, type GlassIntensity,
  type HomeStyle, type LibraryAppearance, type MiniPlayerStyle, type PackId, type PlayerStyle, type ProgressOptions, type ThemeId,
  BACKGROUNDS, CONTROL_STYLES, DEFAULT_ACCENT, DEFAULT_PROGRESS, HOME_STYLES, LIBRARY_STYLES, MINI_STYLES, PACKS,
  PLAYER_STYLES, PROGRESS_STYLES, THEMES, THEME_PALETTE, ARTWORK_SHAPES, GLASS_LEVELS,
} from './definitions'
import { type RGB, fromHex, luminance, parseHex, rgba, scaled, toHex } from './color'
import { trackById } from '../demo/content'
import { isDarkArt, isGlow } from './backgroundsMore'
const FORCES_DARK = (b: AppBackground) => isGlow(b) || isDarkArt(b)

export type Platform = 'ios' | 'android'
export type Scheme = 'dark' | 'light'

export type Appearance = {
  platform: Platform
  /** The window's appearance, which System (and Essential) follow. */
  scheme: Scheme
  theme: ThemeId
  customAccent: string
  studio: CustomTheme | null
  background: AppBackground
  bgIntensity: number
  bgBrightness: number
  home: HomeStyle
  player: PlayerStyle
  library: LibraryAppearance
  progress: ProgressOptions
  controls: ControlStyle
  density: ControlDensity
  artwork: ArtworkPresentation
  mini: MiniPlayerStyle
  glass: GlassIntensity
  /** Lock Screen Studio's look for the system's Now Playing artwork (see LockScreenDemo). */
  lockScreen: LockScreenStyle
  /** The pack last applied; cleared as "customised" once a part differs. */
  pack: PackId | null
}

/** Lock Screen Studio's seven looks; the same stored names as iOS and Android. */
export const LOCK_SCREEN_STYLES = [
  { id: 'originalArtwork', title: 'Original Artwork', summary: 'The cover exactly as the release has it.' },
  { id: 'fullScreen', title: 'Full Screen', summary: 'The cover edge to edge, fading at the foot into a blur of itself, for the full-screen lock screen.' },
  { id: 'cinematic', title: 'Cinematic', summary: 'A widescreen band of the cover between black bars, with a soft vignette.' },
  { id: 'pureOLED', title: 'Pure OLED', summary: 'The cover floating on true black: the darkest look, kind to OLED screens.' },
  { id: 'vinyl', title: 'Vinyl', summary: 'The cover as the label of a black record.' },
  { id: 'gradient', title: 'Gradient', summary: 'The cover on a gradient made from its own two strongest colours.' },
  { id: 'artworkAdaptive', title: 'Artwork Adaptive', summary: 'The cover on a blurred wash of itself, so the edges match.' },
  { id: 'minimal', title: 'Minimal', summary: 'A small cover on a quiet, muted field of its colour.' },
] as const
export type LockScreenStyle = (typeof LOCK_SCREEN_STYLES)[number]['id']

export const DEFAULT_APPEARANCE: Appearance = {
  platform: 'ios', scheme: 'dark', theme: 'system', customAccent: DEFAULT_ACCENT, studio: null,
  background: 'themeCanvas', bgIntensity: 0.7, bgBrightness: 1,
  home: 'signature', player: 'cinematic', library: 'standard', progress: DEFAULT_PROGRESS,
  controls: 'classic', density: 'automatic', artwork: 'automatic', mini: 'liquidGlass', glass: 'standard', lockScreen: 'originalArtwork', pack: null,
}

// MARK: Resolution

export type Resolved = {
  dark: boolean
  canvas: RGB; elevated: RGB; accent: RGB
  text: string; text2: string; text3: string; hairline: string
  card: string; surface: string; glass: string; glassBorder: string; blur: number
  radius: number
  /** CSS for the page fill (studio gradients included). */
  canvasFill: string
}

export function resolveTheme(a: Appearance, trackId: string): Resolved {
  let canvas: RGB, elevated: RGB, accent: RGB, dark: boolean
  const st = a.theme === 'studio' ? a.studio : null
  switch (a.theme) {
    case 'system': {
      const [c, e, ac] = a.scheme === 'dark' ? THEME_PALETTE.dark : THEME_PALETTE.light
      canvas = fromHex(c); elevated = fromHex(e); accent = fromHex(ac); dark = a.scheme === 'dark'
      break
    }
    case 'adaptive': {
      const p = trackById(trackId).palette
      const base = parseHex(p.bg)!
      canvas = scaled(base, 0.55); elevated = scaled(base, 0.9, 0.04); accent = parseHex(p.accent)!; dark = true
      break
    }
    case 'custom': {
      const [c, e] = THEME_PALETTE.dark
      canvas = fromHex(c); elevated = fromHex(e); accent = parseHex(a.customAccent) ?? fromHex(0xffb547); dark = true
      break
    }
    case 'studio': {
      if (!st) { const [c, e, ac] = THEME_PALETTE.dark; canvas = fromHex(c); elevated = fromHex(e); accent = fromHex(ac); dark = true; break }
      canvas = studioCanvas(st); elevated = parseHex(st.card) ?? canvas; accent = parseHex(st.accent) ?? fromHex(0xffb547)
      dark = st.contrast === 'automatic' ? luminance(canvas) < 0.5 : st.contrast === 'light'
      break
    }
    default: {
      const [c, e, ac, s] = THEME_PALETTE[a.theme]
      canvas = fromHex(c); elevated = fromHex(e); accent = fromHex(ac); dark = s === 'dark'
    }
  }
  if (a.background === 'pureBlack' || FORCES_DARK(a.background)) dark = true // forcesDark
  const white = dark
  const text = st ? st.primaryText : white ? '#FFFFFF' : '#111114'
  const text2 = st ? st.secondaryText : white ? 'rgba(255,255,255,.62)' : 'rgba(17,17,20,.58)'
  const text3 = white ? 'rgba(255,255,255,.38)' : 'rgba(17,17,20,.36)'
  const border = st ? st.borderIntensity : 0.3
  const glassOpacity = st ? st.glassOpacity : a.glass === 'reduced' ? 0.96 : a.glass === 'rich' ? 0.42 : 0.66
  const glassBase = st ? (parseHex(st.surface) ?? elevated) : elevated
  return {
    dark, canvas, elevated, accent, text, text2, text3,
    hairline: white ? `rgba(255,255,255,${0.12 * (border / 0.3)})` : `rgba(0,0,0,${0.1 * (border / 0.3)})`,
    card: st ? st.card : toHex(elevated),
    surface: st ? st.surface : toHex(elevated),
    glass: rgba(glassBase, glassOpacity),
    glassBorder: white ? `rgba(255,255,255,${0.08 + 0.3 * border})` : `rgba(0,0,0,${0.04 + 0.2 * border})`,
    blur: a.glass === 'reduced' ? 0 : a.glass === 'rich' ? 28 : 18,
    radius: st ? st.cornerRadius : 18,
    canvasFill: st ? studioFill(st) : toHex(a.background === 'pureBlack' ? { r: 0, g: 0, b: 0 } : canvas),
  }
}

/** The colour a studio page reads as: its stops' average. */
export function studioCanvas(t: CustomTheme): RGB {
  const cs = t.stops.map((s) => parseHex(s.hex) ?? { r: 0, g: 0, b: 0 })
  if (!cs.length) return { r: 0, g: 0, b: 0 }
  const n = cs.length
  return { r: cs.reduce((s, c) => s + c.r, 0) / n, g: cs.reduce((s, c) => s + c.g, 0) / n, b: cs.reduce((s, c) => s + c.b, 0) / n }
}

/** CustomTheme.fillView in CSS. Native 0° runs left to right and 90° top to bottom; CSS 90deg runs left to right. */
export function studioFill(t: CustomTheme): string {
  const stops = [...t.stops].sort((x, y) => x.location - y.location)
  const list = stops.map((s) => `${s.hex} ${(s.location * 100).toFixed(1)}%`).join(', ')
  switch (t.fill) {
    case 'solid': return stops[0]?.hex ?? '#000'
    case 'linear': return `linear-gradient(${t.angle + 90}deg, ${list})`
    case 'radial': return `radial-gradient(circle farthest-corner at ${t.centerX * 100}% ${t.centerY * 100}%, ${list})`
    case 'mesh': {
      // The native 3×3 still mesh, as soft pools at its points over the first stop.
      const c = stops.map((s) => s.hex)
      const pick = (i: number) => c[i % c.length]
      const pts: [number, number, number][] = [[0, 0, 1], [50, 0, 2], [100, 0, 3], [0, 50, 0], [t.centerX * 100, t.centerY * 100, 4],
        [100, 50, 0], [0, 100, 2], [50, 100, 1], [100, 100, 3]]
      return pts.map(([x, y, i]) => `radial-gradient(circle at ${x}% ${y}%, ${pick(i)} 0%, transparent 58%)`).join(', ') + `, ${pick(0)}`
    }
  }
}

// MARK: Store

type Listener = () => void
function createStore<T>(initial: T) {
  let state = initial
  const ls = new Set<Listener>()
  return {
    get: () => state,
    set(next: T | ((s: T) => T)) {
      state = typeof next === 'function' ? (next as (s: T) => T)(state) : next
      ls.forEach((l) => l())
    },
    subscribe(l: Listener) { ls.add(l); return () => ls.delete(l) },
  }
}

const STORAGE_KEY = 'velora.web.appearance.v1'
function loadSaved(): Appearance {
  const fromUrl = readShareParam()
  if (fromUrl) return fromUrl
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return sanitiseAppearance(JSON.parse(raw))
  } catch { /* first visit */ }
  return DEFAULT_APPEARANCE
}


export function useAppearance(): Appearance
export function useAppearance<T>(sel: (a: Appearance) => T): T
export function useAppearance<T>(sel?: (a: Appearance) => T) {
  const get = () => (sel ? sel(appearanceStore.get()) : appearanceStore.get())
  return useSyncExternalStore(appearanceStore.subscribe, get, get)
}

/** Sets parts of the look. A change to a pack's own part marks the pack customised. */
export function setAppearance(patch: Partial<Appearance>) {
  appearanceStore.set((s) => {
    const next = { ...s, ...patch }
    if (next.pack && !('pack' in patch)) {
      const p = PACKS.find((x) => x.id === next.pack)!
      if (!packMatches(p.id, next)) next.pack = null
    }
    return next
  })
}

export function packMatches(id: PackId, a: Appearance) {
  const p = PACKS.find((x) => x.id === id)!
  return a.theme === p.theme && a.background === p.background && a.home === p.home && a.player === p.player
    && a.library === p.library && a.glass === p.glass
}

/** ExperiencePack.apply: every part of the pack at once. */
export function packPatch(id: PackId): Partial<Appearance> {
  const p = PACKS.find((x) => x.id === id)!
  return { theme: p.theme, background: p.background, home: p.home, player: p.player, library: p.library, glass: p.glass, pack: id }
}
export const applyPack = (id: PackId) => setAppearance(packPatch(id))

export function saveLocally() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appearanceStore.get()))
}
export function resetAppearance() {
  appearanceStore.set({ ...DEFAULT_APPEARANCE, platform: appearanceStore.get().platform })
  localStorage.removeItem(STORAGE_KEY)
}

const pickOne = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]
export function randomise() {
  setAppearance({
    theme: pickOne(THEMES.filter((t) => t.id !== 'system')).id, background: pickOne(BACKGROUNDS).id,
    home: pickOne(HOME_STYLES).id, player: pickOne(PLAYER_STYLES).id, library: pickOne(LIBRARY_STYLES).id,
    progress: { ...appearanceStore.get().progress, style: pickOne(PROGRESS_STYLES).id }, controls: pickOne(CONTROL_STYLES).id,
    mini: pickOne(MINI_STYLES).id, glass: pickOne(GLASS_LEVELS).id, artwork: 'automatic', pack: null,
  })
}

// MARK: Sharing through the URL

const b64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))

/** Only what differs from the defaults travels in the link. */
export function shareURL(a: Appearance = appearanceStore.get()): string {
  const diff: Record<string, unknown> = {}
  for (const k of Object.keys(a) as (keyof Appearance)[]) {
    if (JSON.stringify(a[k]) !== JSON.stringify(DEFAULT_APPEARANCE[k])) diff[k] = a[k]
  }
  const url = new URL(location.href)
  url.hash = '#/playground'
  url.searchParams.set('look', b64(JSON.stringify(diff)))
  return url.toString()
}

function readShareParam(): Appearance | null {
  try {
    const v = new URL(location.href).searchParams.get('look')
    return v ? sanitiseAppearance(JSON.parse(unb64(v))) : null
  } catch { return null }
}

const oneOf = <T extends string>(v: unknown, xs: { id: T }[], d: T): T => (xs.some((x) => x.id === v) ? (v as T) : d)
const clamp = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d)

/** Reads a stored or shared look: anything unknown falls back to its default, as the native stores do. */
export function sanitiseAppearance(raw: Record<string, unknown>): Appearance {
  const d = DEFAULT_APPEARANCE
  const pr = (raw.progress ?? {}) as Record<string, unknown>
  return {
    platform: raw.platform === 'android' ? 'android' : 'ios',
    scheme: raw.scheme === 'light' ? 'light' : 'dark',
    theme: raw.theme === 'studio' ? 'studio' : oneOf(raw.theme, THEMES, d.theme),
    customAccent: typeof raw.customAccent === 'string' && parseHex(raw.customAccent) ? raw.customAccent : d.customAccent,
    studio: raw.studio && typeof raw.studio === 'object' ? (raw.studio as CustomTheme) : null,
    background: oneOf(raw.background, BACKGROUNDS, d.background),
    bgIntensity: clamp(raw.bgIntensity, 0, 1, d.bgIntensity),
    bgBrightness: clamp(raw.bgBrightness, 0.5, 1.5, d.bgBrightness),
    home: oneOf(raw.home, HOME_STYLES, d.home),
    player: oneOf(raw.player, PLAYER_STYLES, d.player),
    library: oneOf(raw.library, LIBRARY_STYLES, d.library),
    progress: {
      style: oneOf(pr.style, PROGRESS_STYLES, d.progress.style),
      thickness: clamp(pr.thickness, 2, 12, d.progress.thickness),
      showsThumb: typeof pr.showsThumb === 'boolean' ? pr.showsThumb : true,
      timeLabels: pr.timeLabels === 'elapsedAndTotal' || pr.timeLabels === 'hidden' ? pr.timeLabels : 'elapsedAndRemaining',
      accentHex: typeof pr.accentHex === 'string' && parseHex(pr.accentHex) ? pr.accentHex : undefined,
    },
    controls: oneOf(raw.controls, CONTROL_STYLES, d.controls),
    density: raw.density === 'compact' || raw.density === 'spacious' ? raw.density : 'automatic',
    artwork: oneOf(raw.artwork, ARTWORK_SHAPES, d.artwork),
    mini: oneOf(raw.mini, MINI_STYLES, d.mini),
    glass: oneOf(raw.glass, GLASS_LEVELS, d.glass),
    lockScreen: LOCK_SCREEN_STYLES.some((s) => s.id === raw.lockScreen) ? (raw.lockScreen as LockScreenStyle) : d.lockScreen,
    pack: PACKS.some((p) => p.id === raw.pack) ? (raw.pack as PackId) : null,
  }
}

// Created last: reading a shared link or a saved look needs every helper above.
export const appearanceStore = createStore<Appearance>(loadSaved())
