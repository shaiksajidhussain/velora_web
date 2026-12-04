import { useState } from 'react'
import { Phone } from '../phone/Phone'
import { applyPack, packPatch, setAppearance, useAppearance } from '../engine/appearance'
import { BACKGROUNDS, HOME_STYLES, LIBRARY_STYLES, MINI_STYLES, PACKS, PLAYER_STYLES, PROGRESS_STYLES, THEMES, type PackId } from '../engine/definitions'
import { BackgroundSwatch, PartsProvider, ThemeSwatch, Thumb } from './previews'
import { MiniPlayer, ProgressBar } from '../phone/parts'
import { download, encodeArchive, packFromAppearance } from '../engine/archive'
import { toast } from '../App'

const title = (list: { id: string; title: string }[], id: string) => list.find((x) => x.id === id)?.title ?? id

export default function PacksPage() {
  const a = useAppearance()
  const [sel, setSel] = useState<PackId>(a.pack ?? 'essential')
  const p = PACKS.find((x) => x.id === sel)!
  const o = packPatch(sel)
  const [nav, setNav] = useState({ screen: 'home' as const, player: false, pane: 'player' as const, n: 0 })
  const choose = (id: PackId) => { setSel(id); applyPack(id); setNav((n) => ({ ...n, n: n.n + 1 })) }
  const select = <K extends string>(label: string, list: { id: K; title: string }[], value: K, on: (k: K) => void) =>
    <label className="field">{label}<select value={value} onChange={(e) => on(e.target.value as K)}>{list.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label>

  return <div className="wrap" style={{ paddingTop: 34, paddingBottom: 60 }}>
    <div className="eyebrow">Experience Packs</div>
    <h1 className="h2">{PACKS.length} designed looks.</h1>
    <p className="muted" style={{ maxWidth: 640 }}>Each pack sets the theme, background, Home, Library and player and the glass budget together. None relies on motion. Choose one and the whole phone changes.</p>

    <div className="gallery wide" style={{ marginTop: 24, gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
      {PACKS.map((x) => {
        const xo = packPatch(x.id)
        return <button key={x.id} className="tile" aria-pressed={sel === x.id} onClick={() => choose(x.id)}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            <Thumb override={xo} width={74} crop={500} />
            <Thumb override={xo} width={74} crop={500} player />
            <Thumb override={xo} width={74} crop={500} screen="library" />
          </div>
          <div><div className="t">{x.title}{x.id === 'essential' && <span className="faint" style={{ fontWeight: 500 }}> · Recommended</span>}</div><div className="s">{x.concept}</div></div>
        </button>
      })}
    </div>

    <section style={{ marginTop: 50 }}>
      <div className="split">
        <div style={{ minWidth: 0 }}>
          <div className="eyebrow">{a.pack === sel ? 'Applied to the preview' : 'Preview of the pack · not applied'}</div>
          <h2 className="h2">{p.title}</h2>
          <p className="muted">{p.concept}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 14, marginTop: 20 }}>
            <figure style={{ margin: 0 }}><Thumb override={o} width={150} /><figcaption className="note" style={{ marginTop: 6 }}>Home · {title(HOME_STYLES, p.home)}</figcaption></figure>
            <figure style={{ margin: 0 }}><Thumb override={o} width={150} player crop={760} /><figcaption className="note" style={{ marginTop: 6 }}>Now Playing · {title(PLAYER_STYLES, p.player)}</figcaption></figure>
            <figure style={{ margin: 0 }}><Thumb override={o} width={150} screen="library" /><figcaption className="note" style={{ marginTop: 6 }}>Library · {title(LIBRARY_STYLES, p.library)}</figcaption></figure>
            <figure style={{ margin: 0 }}><ThemeSwatch override={o} /><figcaption className="note" style={{ marginTop: 6 }}>Theme · {title(THEMES, p.theme)}</figcaption>
              <div style={{ marginTop: 12 }}><BackgroundSwatch override={o} /></div><figcaption className="note" style={{ marginTop: 6 }}>Background · {title(BACKGROUNDS, p.background)}</figcaption></figure>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, marginTop: 18 }}>
            <div style={{ background: '#0c0c0f', borderRadius: 14, padding: '12px 16px' }}><div className="note" style={{ marginBottom: 8 }}>Progress · {title(PROGRESS_STYLES, a.progress.style)}</div><PartsProvider override={o} dark><ProgressBar compact /></PartsProvider></div>
            <div style={{ background: '#0c0c0f', borderRadius: 14, padding: '12px 0', overflow: 'hidden' }}><div className="note" style={{ margin: '0 16px 8px' }}>Mini player · {title(MINI_STYLES, a.mini)}</div>
              <PartsProvider override={o} still><div style={{ width: 390, transform: 'scale(.7)', transformOrigin: '0 0', height: 46 }}><MiniPlayer /></div></PartsProvider></div>
          </div>

          <div className="panel" style={{ padding: 18, marginTop: 24 }}>
            <div style={{ fontWeight: 700 }}>Customise this pack</div>
            <p className="note" style={{ margin: '4px 0 14px' }}>Change any part; the pack then shows as customised, as in the apps.</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
              {select('Theme', THEMES, a.theme, (theme) => setAppearance({ theme }))}
              {select('Background', BACKGROUNDS, a.background, (background) => setAppearance({ background }))}
              {select('Home', HOME_STYLES, a.home, (home) => setAppearance({ home }))}
              {select('Now Playing', PLAYER_STYLES, a.player, (player) => setAppearance({ player }))}
              {select('Library', LIBRARY_STYLES, a.library, (library) => setAppearance({ library }))}
              {select('Progress bar', PROGRESS_STYLES, a.progress.style, (style) => setAppearance({ progress: { ...a.progress, style } }))}
              {select('Mini player', MINI_STYLES, a.mini, (mini) => setAppearance({ mini }))}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
              <button className="btn small primary" onClick={() => {
                const pack = packFromAppearance(a, a.pack === sel ? p.title : `${p.title} Custom`)
                download(`${pack.name}.velora.json`, encodeArchive(a.theme === 'studio' && a.studio ? [a.studio] : [], [pack]))
                toast('Exported. Open the file in VELORA on iOS or Android.')
              }}>Export as a pack</button>
              <button className="btn small" onClick={() => choose(sel)}>{a.pack === sel ? `Restore ${p.title}` : `Apply ${p.title}`}</button>
              <a className="btn small" href="#/playground">Open in Playground</a>
            </div>
          </div>
        </div>
        <div className="sticky-phone"><Phone width={340} nav={nav} label={`${p.title} preview`} /></div>
      </div>
    </section>
  </div>
}
