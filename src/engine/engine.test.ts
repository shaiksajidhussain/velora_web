// Checks the web engine against the native apps: the option lists against their source, and the
// appearance file against the shape both apps read and write.
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as D from './definitions'
import { appearanceFromPack, decodeArchive, encodeArchive, ImportError, packFromAppearance, sanitiseTheme, themeFromTemplate } from './archive'
import { DEFAULT_APPEARANCE, resolveTheme, sanitiseAppearance, studioFill } from './appearance'

const IOS = '../Velora/App/BitChord'
const ANDROID = '../VELORA-Android/sharedUi/src/jvmSharedMain/kotlin/com/music/bitchord/ui/velora/VeloraModels.kt'

/** The raw values of a Swift enum's cases, in order. */
function swiftCases(file: string, name: string): string[] {
  const src = readFileSync(`${IOS}/${file}`, 'utf8')
  const body = src.slice(src.indexOf(`enum ${name}`))
  const block = body.slice(body.indexOf('{') + 1, body.indexOf('var id'))
  return [...block.matchAll(/case ([^\n]+)/g)].flatMap((m) => m[1].split('//')[0].split(',').map((s) => s.trim()).filter(Boolean))
    .concat([...block.matchAll(/^\s+([a-zA-Z]+(?:, [a-zA-Z]+)*),?\s*$/gm)].flatMap((m) => m[1].split(',').map((s) => s.trim())))
}
/** The raw values of a Kotlin enum class (the first string argument of each entry). */
function kotlinRaw(name: string): string[] {
  const src = readFileSync(ANDROID, 'utf8')
  const body = src.slice(src.indexOf(`enum class ${name}`))
  const block = body.slice(0, body.search(/;\s*\n/)) // the entries end at a line-final semicolon
  return [...block.matchAll(/\b[A-Z_0-9]+\("([^"]+)"/g)].map((m) => m[1])
}

const native = existsSync(IOS) && existsSync(ANDROID)

describe.runIf(native)('matches the native apps', () => {
  const cases: [string, string, string, { id: string }[]][] = [
    ['DesignSystem/AppearanceModels.swift', 'HomeStyle', 'HomeStyle', D.HOME_STYLES],
    ['DesignSystem/AppearanceModels.swift', 'PlayerStyle', 'PlayerStyle', D.PLAYER_STYLES],
    ['DesignSystem/AppearanceModels.swift', 'LibraryAppearance', 'LibraryAppearance', D.LIBRARY_STYLES],
    ['DesignSystem/BackgroundEngine.swift', 'AppBackground', 'AppBackground', D.BACKGROUNDS],
    ['DesignSystem/PersonalisationModels.swift', 'ControlStyle', 'ControlStyle', D.CONTROL_STYLES],
    ['DesignSystem/PersonalisationModels.swift', 'ArtworkPresentation', 'ArtworkPresentation', D.ARTWORK_SHAPES],
    ['DesignSystem/PersonalisationModels.swift', 'MiniPlayerStyle', 'MiniPlayerStyle', D.MINI_STYLES],
  ]
  for (const [file, swift, kotlin, web] of cases) {
    it(`${swift}: same values as iOS and Android`, () => {
      const ids = web.map((o) => o.id)
      expect(new Set(swiftCases(file, swift))).toEqual(new Set(ids))
      expect(kotlinRaw(kotlin)).toEqual(ids)
    })
  }
  it('ProgressStyle: same values as iOS', () => {
    expect(new Set(swiftCases('DesignSystem/PersonalisationModels.swift', 'ProgressStyle'))).toEqual(new Set(D.PROGRESS_STYLES.map((p) => p.id)))
  })
  it('ThemeID: the twenty built-in themes, as iOS and Android', () => {
    const ios = swiftCases('DesignSystem/AppearanceModels.swift', 'ThemeID').filter((t) => t !== 'studio')
    expect(new Set(ios)).toEqual(new Set(D.THEMES.map((t) => t.id)))
    expect(kotlinRaw('ThemeId').filter((t) => t !== 'studio')).toEqual(D.THEMES.map((t) => t.id))
  })
  it('Experience Packs: the same fourteen, part for part', () => {
    const src = readFileSync(`${IOS}/DesignSystem/ExperiencePacks.swift`, 'utf8')
    expect(new Set(swiftCases('DesignSystem/ExperiencePacks.swift', 'ExperiencePack'))).toEqual(new Set(D.PACKS.map((p) => p.id)))
    // Every pack's theme mapping as written in the Swift switch.
    const themeBlock = src.slice(src.indexOf('var theme: ThemeID'), src.indexOf('var background'))
    for (const p of D.PACKS) expect(themeBlock).toContain(`case .${p.id}: .${p.theme}`)
  })
  it('theme palettes match AppearanceTheme.resolve', () => {
    const src = readFileSync(`${IOS}/DesignSystem/AppearanceTheme.swift`, 'utf8')
    for (const [id, [c, e, a, scheme]] of Object.entries(D.THEME_PALETTE)) {
      if (id === 'dark' || id === 'light') continue
      const hex = (n: number) => '0x' + n.toString(16).toUpperCase().padStart(6, '0')
      expect(src).toContain(`${scheme}(.${id}, ${hex(c)}, ${hex(e)}, ${hex(a)})`)
    }
  })
})

describe('appearance files', () => {
  // The shape iOS's JSONEncoder writes (taken from the Android test that reads it).
  const ios = `{
    "kind" : "velora.appearance",
    "packs" : [ { "artwork" : "automatic", "background" : "silk", "controls" : "glass",
      "customTheme" : "6B1C0E2A-7D1B-4E0A-9A55-0B3C1D2E3F40", "density" : "automatic",
      "glass" : "rich", "home" : "signature", "id" : "0F2C7B5E-1111-4A3B-8C9D-AABBCCDDEEFF",
      "library" : "auroraGlass", "miniPlayer" : "capsule", "name" : "Night Drive", "player" : "orbitGlass",
      "progress" : { "showsThumb" : true, "style" : "silkCurve", "thickness" : 6, "timeLabels" : "elapsedAndTotal" },
      "theme" : "studio" } ],
    "themes" : [ { "accent" : "#7EE8C8", "angle" : 90, "borderIntensity" : 0.3, "card" : "#131A2B",
      "centerX" : 0.5, "centerY" : 0.2, "contrast" : "automatic", "cornerRadius" : 18, "fill" : "mesh",
      "glassOpacity" : 0.7, "id" : "6B1C0E2A-7D1B-4E0A-9A55-0B3C1D2E3F40", "name" : "Aurora Night",
      "primaryText" : "#F2F5FF", "secondaryText" : "#9AA6C4",
      "stops" : [ { "hex" : "#070B1A", "location" : 0 }, { "hex" : "#2A1B4D", "location" : 1 } ],
      "surface" : "#0E1424" } ],
    "version" : 1 }`

  it('reads a file written by iOS, the pack following its theme to a new id', () => {
    const a = decodeArchive(ios)
    expect(a.themes).toHaveLength(1)
    expect(a.packs).toHaveLength(1)
    expect(a.themes[0].id).not.toBe('6B1C0E2A-7D1B-4E0A-9A55-0B3C1D2E3F40')
    expect(a.packs[0].customTheme).toBe(a.themes[0].id)
    expect(a.packs[0].progress.style).toBe('silkCurve')
    expect(a.themes[0].fill).toBe('mesh')
  })

  it('writes every field the native decoders require, in sorted keys', () => {
    const t = themeFromTemplate(0)
    const pack = packFromAppearance({ ...DEFAULT_APPEARANCE, theme: 'studio', studio: t }, 'Mine')
    const out = JSON.parse(encodeArchive([t], [pack]))
    expect(Object.keys(out)).toEqual(['kind', 'packs', 'themes', 'version'])
    expect(out.kind).toBe('velora.appearance')
    expect(out.version).toBe(1)
    // CustomTheme's stored properties (CustomThemes.swift), all non-optional.
    expect(Object.keys(out.themes[0])).toEqual(['accent', 'angle', 'borderIntensity', 'card', 'centerX', 'centerY', 'contrast', 'cornerRadius',
      'fill', 'glassOpacity', 'id', 'name', 'primaryText', 'secondaryText', 'stops', 'surface'])
    expect(Object.keys(out.themes[0].stops[0])).toEqual(['hex', 'location'])
    expect(out.themes[0].id).toMatch(/^[0-9A-F-]{36}$/)
    // CustomPack's stored properties (PersonalisationModels.swift).
    expect(Object.keys(out.packs[0])).toEqual(['artwork', 'background', 'controls', 'customTheme', 'density', 'glass', 'home', 'id', 'library',
      'lockScreen', 'miniPlayer', 'name', 'player', 'progress', 'theme'])
    expect(out.packs[0].customTheme).toBe(t.id)
    // Lock Screen Studio's options, as LockScreenOptions encodes them on both platforms.
    expect(out.packs[0].lockScreen).toEqual({ animated: true, style: 'originalArtwork' })
    // And it reads back.
    expect(decodeArchive(encodeArchive([t], [pack])).packs[0].name).toBe('Mine')
  })

  it('refuses other files with the apps’ messages', () => {
    expect(() => decodeArchive('nope')).toThrow(ImportError)
    expect(() => decodeArchive('{"kind":"other","version":1}')).toThrow("That file isn't a VELORA appearance file.")
    expect(() => decodeArchive('{"kind":"velora.appearance","version":9}')).toThrow('That file was made by a newer VELORA.')
  })

  it('keeps imported values in range, as CustomTheme.sanitised()', () => {
    const t = sanitiseTheme({ ...themeFromTemplate(1), stops: [{ hex: 'bad', location: 3 }], cornerRadius: 99, glassOpacity: -1, name: '  ' })
    expect(t.stops).toHaveLength(2)
    expect(t.cornerRadius).toBe(32)
    expect(t.glassOpacity).toBe(0)
    expect(t.name).toBe('My Theme')
  })
})

describe('engine', () => {
  it('resolves every theme, and Pure OLED Black pins dark', () => {
    for (const t of D.THEMES) expect(resolveTheme({ ...DEFAULT_APPEARANCE, theme: t.id }, 't1').canvasFill).toMatch(/^#|gradient/)
    expect(resolveTheme({ ...DEFAULT_APPEARANCE, theme: 'porcelain', background: 'pureBlack' }, 't1').dark).toBe(true)
    expect(resolveTheme({ ...DEFAULT_APPEARANCE, theme: 'porcelain' }, 't1').dark).toBe(false)
  })
  it('maps the native gradient angle to CSS (0° runs left to right)', () => {
    expect(studioFill({ ...themeFromTemplate(2), angle: 0 })).toMatch(/^linear-gradient\(90deg/)
  })
  it('reads shared looks defensively', () => {
    const a = sanitiseAppearance({ home: 'nope', player: 'vinyl', progress: { thickness: 99 } })
    expect(a.home).toBe('signature')
    expect(a.player).toBe('vinyl')
    expect(a.progress.thickness).toBe(12)
  })
  it('artwork shapes follow PlayerStyles.swift', () => {
    expect(D.artworkIncompatibility('circular', 'vinyl')).toMatch(/built around/)
    expect(D.artworkIncompatibility('fullBleed', 'hiFiStudio')).toMatch(/full bleed/)
    expect(D.artworkIncompatibility('rounded', 'classic')).toBeNull()
  })
})

describe('lock screen', () => {
  it('a pack carries the look, and an old pack or an unknown look leaves it alone', () => {
    const pack = packFromAppearance({ ...DEFAULT_APPEARANCE, lockScreen: 'vinyl' }, 'Night')
    expect(pack.lockScreen).toEqual({ style: 'vinyl', animated: true })
    expect(appearanceFromPack(pack, [], DEFAULT_APPEARANCE).lockScreen).toBe('vinyl')
    const { lockScreen: _, ...old } = pack
    expect(appearanceFromPack(old, [], DEFAULT_APPEARANCE).lockScreen).toBeUndefined()
    expect(appearanceFromPack({ ...pack, lockScreen: { style: 'hologram', animated: true } }, [], DEFAULT_APPEARANCE).lockScreen).toBeUndefined()
    expect(sanitiseAppearance({ lockScreen: 'pureOLED' }).lockScreen).toBe('pureOLED')
    expect(sanitiseAppearance({ lockScreen: 'hologram' }).lockScreen).toBe('originalArtwork')
  })
})
