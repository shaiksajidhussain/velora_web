import { useEffect, useRef, useState } from 'react'
import { Phone } from '../phone/Phone'
import type { PlayerPane, Screen } from '../phone/context'
import { AppearancePanel, Segmented, type Tab } from './AppearancePanel'
import {
  type Appearance, appearanceStore, packPatch, randomise, resetAppearance, saveLocally, sanitiseAppearance, setAppearance, shareURL, useAppearance,
} from '../engine/appearance'
import { HOME_STYLES, PACKS, PLAYER_STYLES, THEMES, type Option } from '../engine/definitions'
import { appearanceFromPack, decodeArchive, download, encodeArchive, ImportError, packFromAppearance } from '../engine/archive'
import { addThemes } from './themesStore'
import { toast } from '../App'
import { LockScreenDemo } from './LockScreenDemo'

const SCREENS: [string, Screen, boolean, PlayerPane][] = [
  ['Home', 'home', false, 'player'], ['Explore', 'explore', false, 'player'], ['Search', 'search', false, 'player'], ['Library', 'library', false, 'player'],
  ['Now Playing', 'home', true, 'player'], ['Lyrics', 'home', true, 'lyrics'], ['Queue', 'home', true, 'queue'], ['Profile', 'profile', false, 'player'], ['Settings', 'settings', false, 'player'],
]

type Dim = 'player' | 'home' | 'theme' | 'pack' | 'platform' | 'scheme'
const DIMS: Option<Dim>[] = [
  { id: 'player', title: 'Player layouts' }, { id: 'home', title: 'Home layouts' }, { id: 'theme', title: 'Themes' },
  { id: 'pack', title: 'Experience Packs' }, { id: 'platform', title: 'iOS vs Android' }, { id: 'scheme', title: 'Light vs dark' },
]
const CHOICES: Record<Dim, Option<string>[]> = {
  player: PLAYER_STYLES, home: HOME_STYLES, theme: THEMES, pack: PACKS.map((p) => ({ id: p.id, title: p.title })),
  platform: [{ id: 'ios', title: 'iOS' }, { id: 'android', title: 'Android' }], scheme: [{ id: 'light', title: 'Light' }, { id: 'dark', title: 'Dark' }],
}
const DEFAULT_PAIR: Record<Dim, [string, string]> = {
  player: ['vinyl', 'orbitGlass'], home: ['signature', 'editorialStudio'], theme: ['amethyst', 'porcelain'], pack: ['liquid', 'editorial'],
  platform: ['ios', 'android'], scheme: ['light', 'dark'],
}
const overrideFor = (d: Dim, v: string): Partial<Appearance> =>
  d === 'pack' ? packPatch(v as never) : d === 'theme' ? { theme: v as never, background: 'themeCanvas' } : d === 'scheme' ? { scheme: v as never, theme: 'system', background: 'themeCanvas' } : { [d]: v }

export default function Playground() {
  const a = useAppearance()
  const [nav, setNav] = useState({ screen: 'home' as Screen, player: false, pane: 'player' as PlayerPane, n: 0 })
  const [active, setActive] = useState('Home')
  const [compare, setCompare] = useState(false)
  const [dim, setDim] = useState<Dim>('player')
  const [pair, setPair] = useState<[string, string]>(DEFAULT_PAIR.player)
  const [full, setFull] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const [w, setW] = useState(() => innerWidth)
  useEffect(() => { const f = () => setW(innerWidth); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  useEffect(() => { if (!full) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false); addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [full])

  const go = ([label, screen, player, pane]: (typeof SCREENS)[number]) => { setActive(label); setNav((n) => ({ screen, player, pane, n: n.n + 1 })) }
  const byLabel = (l: string) => go(SCREENS.find((s) => s[0] === l)!)
  // Show the part being changed: the player for its controls, the Library for its layouts.
  const onTab = (t: Tab) => {
    if (['Now Playing', 'Progress', 'Controls', 'Artwork'].includes(t)) byLabel('Now Playing')
    else if (t === 'Library') byLabel('Library')
    else if (t !== 'Device' && (nav.player || nav.screen !== 'home')) byLabel('Home')
  }
  const phoneW = w < 640 ? (compare ? Math.min(170, (w - 48) / 2) : 190) : 360
  const overA = compare ? overrideFor(dim, pair[0]) : undefined
  const overB = compare ? overrideFor(dim, pair[1]) : undefined

  async function importFile(f: File) {
    try {
      const archive = decodeArchive(await f.text())
      addThemes(archive.themes)
      if (archive.packs[0]) setAppearance(sanitiseAppearance({ ...appearanceStore.get(), ...appearanceFromPack(archive.packs[0], archive.themes, appearanceStore.get()) }))
      else if (archive.themes[0]) setAppearance({ theme: 'studio', studio: archive.themes[0] })
      toast(`Imported ${archive.themes.length} theme${archive.themes.length === 1 ? '' : 's'} and ${archive.packs.length} pack${archive.packs.length === 1 ? '' : 's'}`)
    } catch (e) { toast(e instanceof ImportError ? e.message : "That file isn't a VELORA appearance file.") }
  }
  function exportLook() {
    const name = prompt('Name this pack', a.pack ? `${PACKS.find((p) => p.id === a.pack)!.title} Custom` : 'My Pack')
    if (name === null) return
    const pack = packFromAppearance(a, name)
    download(`${pack.name.replace(/[^\w -]/g, '')}.velora.json`, encodeArchive(a.theme === 'studio' && a.studio ? [a.studio] : [], [pack]))
    toast('Exported. Open the file in VELORA on iOS or Android.')
  }

  const toolbar = <div className="chips" style={{ gap: 8 }}>
    <button className="btn small" onClick={() => setFull(true)}>Full screen</button>
    <button className="btn small" aria-pressed={compare} onClick={() => { setCompare(!compare); if (!compare && dim === 'player') byLabel('Now Playing') }} style={compare ? { borderColor: 'var(--site-accent)' } : undefined}>Compare</button>
    <button className="btn small" onClick={() => { randomise(); toast('A random look') }}>Randomise</button>
    <button className="btn small" onClick={() => { resetAppearance(); toast('Back to the defaults') }}>Reset</button>
    <button className="btn small" onClick={() => { saveLocally(); toast('Saved in this browser') }}>Save</button>
    <button className="btn small" onClick={async () => { const u = shareURL(); try { await navigator.clipboard.writeText(u); toast('Link copied') } catch { prompt('Copy this link', u) } }}>Share link</button>
    <button className="btn small" onClick={() => file.current?.click()}>Import</button>
    <button className="btn small" onClick={exportLook}>Export pack</button>
    <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = '' }} />
  </div>

  const screenNav = <div className="chips screen-chips" role="group" aria-label="Screens" style={{ justifyContent: 'center' }}>
    {SCREENS.map((s) => <button key={s[0]} className="chip" aria-pressed={active === s[0]} onClick={() => go(s)}>{s[0]}</button>)}
  </div>

  return <div className="wrap" style={{ paddingTop: 34, paddingBottom: 60 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 20, flexWrap: 'wrap' }}>
      <div><div className="eyebrow">Playground</div><h1 className="h2" style={{ marginBottom: 0 }}>VELORA, live.</h1>
        <p className="muted" style={{ margin: '8px 0 0' }}>Tap anything in the phone. Every choice on the right changes it at once. Playback is simulated.</p></div>
      <Segmented label="Platform" options={[{ id: 'ios', title: 'iOS' }, { id: 'android', title: 'Android' }]} value={a.platform} onPick={(platform) => setAppearance({ platform })} />
    </div>
    <div style={{ marginTop: 18 }}>{toolbar}</div>

    {compare && <div className="panel" style={{ padding: 18, marginTop: 18 }}>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontWeight: 700 }}>Compare</span>
        <Segmented label="What to compare" options={DIMS} value={dim} onPick={(d) => { setDim(d); setPair(DEFAULT_PAIR[d]); byLabel(d === 'player' ? 'Now Playing' : 'Home') }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, marginTop: 14 }}>
        {[0, 1].map((i) => <label key={i} className="field">{i ? 'Right' : 'Left'}
          <select value={pair[i]} onChange={(e) => setPair((p) => (i ? [p[0], e.target.value] : [e.target.value, p[1]]))}>
            {CHOICES[dim].map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
          </select></label>)}
      </div>
      <p className="note" style={{ marginTop: 10 }}>Both phones play the same song from the same queue, so only the look differs.</p>
    </div>}

    <div className={`split ${compare ? 'one' : 'play'}`} style={{ marginTop: 24 }}>
      <div className="sticky-phone" style={{ display: 'grid', gap: 14, justifyItems: 'center', position: compare ? 'relative' : undefined, top: compare ? 0 : undefined }}>
        {compare
          ? <div className="compare-grid">
              {[overA, overB].map((o, i) => <div key={i} style={{ display: 'grid', gap: 10, justifyItems: 'center' }}>
                <div style={{ fontWeight: 700 }}>{CHOICES[dim].find((x) => x.id === pair[i])?.title}</div>
                <Phone width={phoneW} override={o} nav={nav} label={`Comparison ${i ? 'right' : 'left'}`} />
              </div>)}
            </div>
          : <Phone width={phoneW} nav={nav} label="Live VELORA preview" />}
        {screenNav}
      </div>
      {!compare && <AppearancePanel onTab={onTab} />}
    </div>
    {compare && <div style={{ marginTop: 26 }}><AppearancePanel onTab={onTab} /></div>}

    <LockScreenDemo />

    {full && <div className="fullscreen" role="dialog" aria-modal aria-label="Full-screen preview">
      <div style={{ display: 'grid', gap: 14, justifyItems: 'center' }}>
        <Phone width={Math.min(innerHeight * 0.44, innerWidth - 32)} nav={nav} label="Full-screen VELORA preview" />
        {screenNav}
      </div>
      <button className="btn" onClick={() => setFull(false)} style={{ position: 'absolute', top: 18, right: 18 }}>Close</button>
    </div>}
  </div>
}
