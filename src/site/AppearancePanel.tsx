// Every appearance choice the native apps offer, as visual galleries. Each pick updates every live
// preview at once (they all read the one appearance store).
import { useState, type ReactNode } from 'react'
import { type Appearance, applyPack, setAppearance, useAppearance, resolveTheme } from '../engine/appearance'
import {
  ARTWORK_SHAPES, BACKGROUNDS, CONTROL_DENSITIES, CONTROL_STYLES, GLASS_LEVELS, HOME_STYLES, LIBRARY_STYLES, MINI_STYLES, PACKS,
  PLAYER_STYLES, PROGRESS_STYLES, THEMES, TIME_LABELS, artworkIncompatibility, type ArtworkPresentation, type PackId,
} from '../engine/definitions'
import { BackgroundSwatch, Gallery, PartsProvider, ThemeSwatch, Thumb } from './previews'
import { Controls, MiniPlayer, ProgressBar } from '../phone/parts'
import { cover } from '../demo/artwork'
import { toHex } from '../engine/color'

export const TABS = ['Packs', 'Theme', 'Background', 'Home', 'Now Playing', 'Library', 'Progress', 'Controls', 'Artwork', 'Mini Player', 'Device'] as const
export type Tab = (typeof TABS)[number]

const Section = ({ title, children, note }: { title: string; children: ReactNode; note?: string }) =>
  <div style={{ marginTop: 18 }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
    <div style={{ fontWeight: 700, fontSize: 14 }}>{title}</div>{note && <div className="faint" style={{ fontSize: 12 }}>{note}</div>}</div>{children}</div>

export function Segmented<K extends string>({ options, value, onPick, label }: { options: { id: K; title: string }[]; value: K; onPick: (k: K) => void; label: string }) {
  return <div className="chips" role="group" aria-label={label}>
    {options.map((o) => <button key={o.id} className="chip" aria-pressed={o.id === value} onClick={() => onPick(o.id)}>{o.title}</button>)}
  </div>
}

export function PackCard({ id, active, onPick, rich }: { id: PackId; active: boolean; onPick: () => void; rich?: boolean }) {
  const p = PACKS.find((x) => x.id === id)!
  const a = useAppearance()
  const r = resolveTheme({ ...a, theme: p.theme, background: p.background }, 't1')
  const o: Partial<Appearance> = { theme: p.theme, background: p.background, home: p.home, player: p.player, library: p.library, glass: p.glass }
  return <button className="tile" aria-pressed={active} onClick={onPick}>
    {rich
      ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
          <Thumb override={o} width={86} crop={520} />
          <Thumb override={o} width={86} crop={520} player />
          <Thumb override={o} width={86} crop={520} screen="library" />
        </div>
      : <div className="swatch" style={{ background: r.canvasFill, aspectRatio: 1.6 }}>
          <img src={cover(['t1', 't6', 't9', 't4', 't2', 't4', 't7', 't12', 't5', 't12', 't10', 't6', 't2', 't3'][PACKS.indexOf(p)])} alt="" style={{ position: 'absolute', left: 10, top: 10, width: 46, height: 46, borderRadius: 8 }} />
          <span style={{ position: 'absolute', right: 10, bottom: 10, width: 20, height: 20, borderRadius: 99, background: toHex(r.accent) }} />
          {id === 'essential' && <span style={{ position: 'absolute', right: 8, top: 8, fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 99, background: '#ffb547', color: '#111' }}>Recommended</span>}
        </div>}
    <div><div className="t">{p.title}</div><div className="s">{p.concept}</div></div>
  </button>
}

export function AppearancePanel({ tab: initial = 'Packs', onTab, hide = [] }: { tab?: Tab; onTab?: (t: Tab) => void; hide?: Tab[] }) {
  const [tab, setTab] = useState<Tab>(hide.includes(initial) ? TABS.find((t) => !hide.includes(t))! : initial)
  const a = useAppearance()
  const pick = (t: Tab) => { setTab(t); onTab?.(t) }
  const tw = 128
  return <div className="panel" style={{ minWidth: 0 }}>
    <div className="tabs" role="tablist" aria-label="Appearance">
      {TABS.filter((t) => !hide.includes(t)).map((t) => <button key={t} role="tab" aria-selected={t === tab} onClick={() => pick(t)}>{t}</button>)}
    </div>
    <div style={{ padding: '4px 18px 22px' }} role="tabpanel" aria-label={tab}>
      {tab === 'Packs' && <Section title="Experience Packs" note={a.pack ? `${PACKS.find((p) => p.id === a.pack)!.title} applied` : 'Customised'}>
        <div className="gallery wide">{PACKS.map((p) => <PackCard key={p.id} id={p.id} active={a.pack === p.id} onPick={() => applyPack(p.id)} />)}</div>
      </Section>}

      {tab === 'Theme' && <>
        <Section title="Built-in themes" note={`${THEMES.length} themes`}>
          <Gallery label="Themes" options={a.studio ? [...THEMES, { id: 'studio', title: a.studio.name, summary: 'From Theme Studio' }] : THEMES} value={a.theme}
            onPick={(theme) => setAppearance({ theme })} picture={(theme) => <ThemeSwatch override={{ theme }} />} />
        </Section>
        <Section title="Custom accent" note="Used by the Custom Accent theme">
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <input type="color" value={a.customAccent} aria-label="Custom accent colour" onChange={(e) => setAppearance({ customAccent: e.target.value.toUpperCase(), theme: 'custom' })} />
            <input type="text" value={a.customAccent} aria-label="Custom accent HEX" maxLength={7} onChange={(e) => /^#[0-9a-fA-F]{6}$/.test(e.target.value) && setAppearance({ customAccent: e.target.value.toUpperCase(), theme: 'custom' })}
              style={{ width: 100, background: 'var(--site-raised)', border: '1px solid var(--site-line)', borderRadius: 10, padding: '7px 10px', color: 'inherit', font: 'inherit' }} />
            <a href="#/studio" className="btn small" style={{ marginLeft: 'auto' }}>Open Theme Studio</a>
          </div>
        </Section>
        <Section title="Appearance" note="System and Essential follow this">
          <Segmented label="Light or dark" options={[{ id: 'dark', title: 'Dark' }, { id: 'light', title: 'Light' }]} value={a.scheme} onPick={(scheme) => setAppearance({ scheme })} />
        </Section>
      </>}

      {tab === 'Background' && <>
        <Section title="Backgrounds" note="All still: drawn once, no motion">
          <Gallery label="Backgrounds" options={BACKGROUNDS} value={a.background} onPick={(background) => setAppearance({ background })} picture={(background) => <BackgroundSwatch override={{ background }} />} />
        </Section>
        <Section title="Tuning">
          <label className="field">Intensity <input className="site" type="range" min={0} max={1} step={0.01} value={a.bgIntensity} onChange={(e) => setAppearance({ bgIntensity: +e.target.value })} /></label>
          <label className="field" style={{ marginTop: 10 }}>Brightness <input className="site" type="range" min={0.5} max={1.5} step={0.01} value={a.bgBrightness} onChange={(e) => setAppearance({ bgBrightness: +e.target.value })} /></label>
        </Section>
      </>}

      {tab === 'Home' && <Section title="Home layouts" note={`${HOME_STYLES.length} layouts`}>
        <Gallery label="Home layouts" options={HOME_STYLES} value={a.home} onPick={(home) => setAppearance({ home })} picture={(home) => <Thumb override={{ home }} width={tw} />} />
      </Section>}

      {tab === 'Now Playing' && <Section title="Now Playing layouts" note={`${PLAYER_STYLES.length} layouts`}>
        <Gallery label="Now Playing layouts" options={PLAYER_STYLES} value={a.player} onPick={(player) => setAppearance({ player })} picture={(player) => <Thumb override={{ player }} width={tw} crop={760} player />} />
      </Section>}

      {tab === 'Library' && <Section title="Library layouts" note={`${LIBRARY_STYLES.length} layouts`}>
        <Gallery label="Library layouts" options={LIBRARY_STYLES} value={a.library} onPick={(library) => setAppearance({ library })} picture={(library) => <Thumb override={{ library }} width={tw} screen="library" />} />
      </Section>}

      {tab === 'Progress' && <>
        <Section title="Progress bar styles" note="Drag any bar to seek">
          <div style={{ display: 'grid', gap: 10 }}>
            {PROGRESS_STYLES.map((p) => <div key={p.id} className="tile" data-on={a.progress.style === p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, cursor: 'default' }}>
              <button className="pbtn" aria-pressed={a.progress.style === p.id} onClick={() => setAppearance({ progress: { ...a.progress, style: p.id } })}
                style={{ width: 130, flex: 'none', textAlign: 'left', placeItems: 'initial', color: 'inherit' }}><div className="t">{p.title}</div><div className="s">{p.summary}</div></button>
              <div style={{ flex: 1, minWidth: 0, background: '#0f0f12', borderRadius: 12, padding: '10px 14px' }}>
                <PartsProvider override={{ progress: { ...a.progress, style: p.id } }} dark><ProgressBar compact /></PartsProvider>
              </div>
            </div>)}
          </div>
        </Section>
        <Section title="Options">
          <label className="field">Thickness ({a.progress.thickness} pt) <input className="site" type="range" min={2} max={12} step={1} value={a.progress.thickness} onChange={(e) => setAppearance({ progress: { ...a.progress, thickness: +e.target.value } })} /></label>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 12, flexWrap: 'wrap' }}>
            <label className="note" style={{ color: 'var(--site-muted)' }}><input type="checkbox" checked={a.progress.showsThumb} onChange={(e) => setAppearance({ progress: { ...a.progress, showsThumb: e.target.checked } })} /> Show handle</label>
            <label className="note" style={{ color: 'var(--site-muted)' }}>Accent <input type="color" value={a.progress.accentHex ?? '#FFB547'} onChange={(e) => setAppearance({ progress: { ...a.progress, accentHex: e.target.value.toUpperCase() } })} /></label>
            {a.progress.accentHex && <button className="btn small" onClick={() => setAppearance({ progress: { ...a.progress, accentHex: undefined } })}>Use theme accent</button>}
          </div>
          <div style={{ marginTop: 12 }}><Segmented label="Time labels" options={TIME_LABELS} value={a.progress.timeLabels} onPick={(timeLabels) => setAppearance({ progress: { ...a.progress, timeLabels } })} /></div>
        </Section>
      </>}

      {tab === 'Controls' && <>
        <Section title="Player control styles" note={`${CONTROL_STYLES.length} styles`}>
          <Gallery label="Control styles" wide options={CONTROL_STYLES} value={a.controls} onPick={(controls) => setAppearance({ controls })}
            picture={(controls) => <div style={{ background: 'linear-gradient(#2a1d2e, #120d14)', borderRadius: 12, padding: '14px 8px', pointerEvents: 'none' }}>
              <PartsProvider override={{ controls }} still dark><Controls color="#fff" size={0.62} extras={false} playFill="#fff" playInk="#111" /></PartsProvider></div>} />
        </Section>
        <Section title="Density"><Segmented label="Control density" options={CONTROL_DENSITIES} value={a.density} onPick={(density) => setAppearance({ density })} /></Section>
      </>}

      {tab === 'Artwork' && <Section title="Artwork shapes" note={`For ${PLAYER_STYLES.find((p) => p.id === a.player)!.title}`}>
        <div className="gallery">{ARTWORK_SHAPES.map((s) => {
          const why = artworkIncompatibility(s.id, a.player)
          return <button key={s.id} className="tile" aria-pressed={a.artwork === s.id} disabled={!!why} title={why ?? undefined} onClick={() => setAppearance({ artwork: s.id })} style={{ opacity: why ? 0.45 : 1, cursor: why ? 'not-allowed' : 'pointer' }}>
            <ArtShape shape={s.id} />
            <div><div className="t">{s.title}</div>{why && <div className="s">{why}</div>}</div>
          </button>
        })}</div>
      </Section>}

      {tab === 'Mini Player' && <Section title="Mini-player styles" note="Tap one in the phone to open the player">
        <Gallery label="Mini-player styles" wide options={MINI_STYLES} value={a.mini} onPick={(mini) => setAppearance({ mini })}
          picture={(mini) => <div style={{ background: '#121214', borderRadius: 12, padding: '18px 0', pointerEvents: 'none', overflow: 'hidden' }}>
            <PartsProvider override={{ mini }} still><div style={{ width: 340, transform: 'scale(.62)', transformOrigin: '0 50%', marginRight: -130 }}><MiniPlayer /></div></PartsProvider></div>} />
      </Section>}

      {tab === 'Device' && <>
        <Section title="Platform"><Segmented label="Platform" options={[{ id: 'ios', title: 'iOS' }, { id: 'android', title: 'Android' }]} value={a.platform} onPick={(platform) => setAppearance({ platform })} /></Section>
        <Section title="Appearance"><Segmented label="Light or dark" options={[{ id: 'dark', title: 'Dark' }, { id: 'light', title: 'Light' }]} value={a.scheme} onPick={(scheme) => setAppearance({ scheme })} /></Section>
        <Section title="Liquid Glass"><Segmented label="Glass" options={GLASS_LEVELS} value={a.glass} onPick={(glass) => setAppearance({ glass })} /></Section>
      </>}
    </div>
  </div>
}

function ArtShape({ shape }: { shape: ArtworkPresentation }) {
  const r = shape === 'square' ? 0 : shape === 'rounded' ? 18 : shape === 'circular' ? 999 : shape === 'framed' ? 2 : 10
  return <div style={{ display: 'grid', placeItems: 'center', height: 120, background: 'linear-gradient(#1b2240, #0c0f1e)', borderRadius: 12, overflow: 'hidden' }}>
    {shape === 'fullBleed'
      ? <img src={cover('t1')} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      : <div style={{ padding: shape === 'framed' ? 6 : 0, background: shape === 'framed' ? '#f6f3ec' : undefined }}>
          <img src={cover('t1')} alt="" style={{ width: 84, height: 84, borderRadius: r, display: 'block' }} />
        </div>}
  </div>
}
