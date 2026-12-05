// The file a theme or a pack travels in: AppearanceArchive (CustomThemes.swift) and
// VeloraAppearance.importJson (Android). Same keys, same kinds, same version, same messages.
import { type CustomTheme, ARCHIVE_KIND, CORNER_RANGE, SCHEMA_VERSION, STOP_RANGE, THEME_TEMPLATES, PACKS } from './definitions'
import { parseHex } from './color'
import { type Appearance, type LockScreenStyle, LOCK_SCREEN_STYLES } from './appearance'

/** CustomPack, as both apps store it. */
export type CustomPack = {
  id: string; name: string; theme: string; customTheme?: string; background: string; home: string; library: string
  player: string; progress: { style: string; thickness: number; showsThumb: boolean; timeLabels: string; accentHex?: string }
  controls: string; density: string; miniPlayer: string; artwork: string; glass: string
  /** Lock Screen Studio (absent in packs made before it: those leave the lock screen alone). */
  lockScreen?: { style: string; animated: boolean }
}

export type Archive = { kind: string; version: number; themes: CustomTheme[]; packs: CustomPack[] }

/** iOS writes upper-case UUIDs; both apps read either case. */
export const uuid = () => crypto.randomUUID().toUpperCase()

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** CustomTheme.sanitised(). */
export function sanitiseTheme(t: CustomTheme): CustomTheme {
  const o = { ...t, stops: t.stops.map((s) => ({ ...s })) }
  o.name = String(o.name ?? '').trim().slice(0, 40) || 'My Theme'
  o.stops = o.stops.filter((s) => parseHex(s.hex)).slice(0, STOP_RANGE[1])
  while (o.stops.length < STOP_RANGE[0]) o.stops.push({ hex: '#101014', location: 1 })
  o.stops.forEach((s) => (s.location = clamp(Number(s.location) || 0, 0, 1)))
  o.stops.sort((a, b) => a.location - b.location)
  for (const k of ['accent', 'card', 'surface', 'primaryText', 'secondaryText'] as const) if (!parseHex(o[k] ?? '')) o[k] = '#888888'
  o.angle = (Number(o.angle) || 0) % 360
  o.centerX = clamp(Number(o.centerX) || 0, 0, 1)
  o.centerY = clamp(Number(o.centerY) || 0, 0, 1)
  o.glassOpacity = clamp(Number(o.glassOpacity) || 0, 0, 1)
  o.borderIntensity = clamp(Number(o.borderIntensity) || 0, 0, 1)
  o.cornerRadius = clamp(Number(o.cornerRadius) || 18, CORNER_RANGE[0], CORNER_RANGE[1])
  if (!['solid', 'linear', 'radial', 'mesh'].includes(o.fill)) o.fill = 'linear'
  if (!['automatic', 'light', 'dark'].includes(o.contrast)) o.contrast = 'automatic'
  return o
}

export const themeFromTemplate = (i: number): CustomTheme => sanitiseTheme({ ...structuredClone(THEME_TEMPLATES[i]), id: uuid() })

/** A pack from the current look, as the native Save as Pack writes it. */
export function packFromAppearance(a: Appearance, name: string): CustomPack {
  const p: CustomPack = {
    id: uuid(), name: name.trim().slice(0, 40) || 'My Pack', theme: a.theme, background: a.background, home: a.home,
    library: a.library, player: a.player,
    progress: { style: a.progress.style, thickness: a.progress.thickness, showsThumb: a.progress.showsThumb, timeLabels: a.progress.timeLabels,
      ...(a.progress.accentHex ? { accentHex: a.progress.accentHex } : {}) },
    controls: a.controls, density: a.density, miniPlayer: a.mini, artwork: a.artwork, glass: a.glass,
    lockScreen: { style: a.lockScreen, animated: true },
  }
  if (a.theme === 'studio' && a.studio) p.customTheme = a.studio.id
  return p
}

/** Sorted keys, as iOS's JSONEncoder writes with .sortedKeys. */
function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys)
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys((v as Record<string, unknown>)[k])]))
  return v
}

export function encodeArchive(themes: CustomTheme[] = [], packs: CustomPack[] = []): string {
  const archive: Archive = { kind: ARCHIVE_KIND, version: SCHEMA_VERSION, themes: themes.map(sanitiseTheme), packs }
  return JSON.stringify(sortKeys(archive), null, 2)
}

export class ImportError extends Error {}

/** AppearanceArchive.decode: new identities for everything, the pack following its theme's new id. */
export function decodeArchive(text: string): Archive {
  let raw: Archive
  try { raw = JSON.parse(text) } catch { throw new ImportError("That file isn't a VELORA appearance file.") }
  if (!raw || typeof raw !== 'object' || typeof raw.kind !== 'string' || typeof raw.version !== 'number')
    throw new ImportError("That file isn't a VELORA appearance file.")
  if (raw.kind !== ARCHIVE_KIND) throw new ImportError("That file isn't a VELORA appearance file.")
  if (raw.version > SCHEMA_VERSION) throw new ImportError('That file was made by a newer VELORA.')
  const ids = new Map<string, string>()
  const themes = (raw.themes ?? []).map((t) => {
    const fresh = uuid()
    ids.set(String(t.id).toUpperCase(), fresh)
    return sanitiseTheme({ ...t, id: fresh })
  })
  const packs = (raw.packs ?? []).map((p) => {
    const out: CustomPack = { ...p, id: uuid(), name: String(p.name ?? '').trim().slice(0, 40) || 'My Pack' }
    if (p.customTheme) {
      const n = ids.get(String(p.customTheme).toUpperCase())
      if (n) out.customTheme = n
      else delete out.customTheme
    }
    return out
  })
  return { kind: ARCHIVE_KIND, version: SCHEMA_VERSION, themes, packs }
}

/** The appearance a pack describes (unknown parts keep the current look's). */
export function appearanceFromPack(p: CustomPack, themes: CustomTheme[], base: Appearance): Partial<Appearance> {
  const studio = p.customTheme ? themes.find((t) => t.id === p.customTheme) ?? null : null
  return {
    theme: p.theme as Appearance['theme'], studio: studio ?? base.studio, background: p.background as Appearance['background'],
    home: p.home as Appearance['home'], library: p.library as Appearance['library'], player: p.player as Appearance['player'],
    progress: { ...base.progress, ...(p.progress as Appearance['progress']) }, controls: p.controls as Appearance['controls'],
    density: p.density as Appearance['density'], mini: p.miniPlayer as Appearance['mini'], artwork: p.artwork as Appearance['artwork'],
    glass: p.glass as Appearance['glass'], pack: null,
    ...(p.lockScreen && LOCK_SCREEN_STYLES.some((s) => s.id === p.lockScreen!.style) ? { lockScreen: p.lockScreen.style as LockScreenStyle } : {}),
  }
}

export function download(name: string, text: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export const packTitle = (id: string) => PACKS.find((p) => p.id === id)?.title ?? id
