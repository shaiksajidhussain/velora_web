// Theme Studio: Custom Theme Studio (CustomThemes.swift) on the web, writing the same JSON.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Phone } from '../phone/Phone'
import { setAppearance, studioFill, useAppearance } from '../engine/appearance'
import { CORNER_RANGE, STOP_RANGE, THEME_TEMPLATES, type CustomTheme, type ThemeFillKind } from '../engine/definitions'
import { decodeArchive, download, encodeArchive, ImportError, sanitiseTheme, themeFromTemplate, uuid } from '../engine/archive'
import { parseHex } from '../engine/color'
import { addThemes, deleteTheme, upsertTheme, useThemes } from './themesStore'
import { Segmented } from './AppearancePanel'
import { toast } from '../App'
import type { Screen } from '../phone/context'

function Colour({ label, value, onChange }: { label: string; value: string; onChange: (hex: string) => void }) {
  const [text, setText] = useState(value)
  useEffect(() => { setText(value) }, [value])
  return <label className="field">{label}
    <span style={{ display: 'flex', gap: 8 }}>
      <input type="color" value={parseHex(value) ? value : '#888888'} onChange={(e) => onChange(e.target.value.toUpperCase())} aria-label={`${label} colour`} />
      <input type="text" value={text} maxLength={7} aria-label={`${label} HEX`} style={{ width: 96 }}
        onChange={(e) => { setText(e.target.value); if (parseHex(e.target.value)) onChange(('#' + e.target.value.replace('#', '')).toUpperCase()) }} />
    </span>
  </label>
}

const Slider = ({ label, value, min, max, step, onChange, fmt }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; fmt?: (v: number) => string }) =>
  <label className="field">{label} <span className="faint">{fmt ? fmt(value) : value}</span>
    <input className="site" type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} /></label>

const Group = ({ title, children }: { title: string; children: ReactNode }) =>
  <div style={{ borderTop: '1px solid var(--site-line)', padding: '16px 0' }}><div style={{ fontWeight: 700, marginBottom: 12 }}>{title}</div>{children}</div>

export default function Studio() {
  const a = useAppearance()
  const saved = useThemes()
  const [t, setT] = useState<CustomTheme>(() => (a.theme === 'studio' && a.studio ? a.studio : themeFromTemplate(0)))
  const [screen, setScreen] = useState<Screen>('home')
  const [nav, setNav] = useState({ screen: 'home' as Screen, player: false, pane: 'player' as const, n: 0 })
  const file = useRef<HTMLInputElement>(null)

  // The preview always shows the theme being edited.
  useEffect(() => { setAppearance({ theme: 'studio', studio: t, background: 'themeCanvas' }) }, [t])
  const edit = (p: Partial<CustomTheme>) => setT((x) => ({ ...x, ...p }))
  const isSaved = saved.some((x) => x.id === t.id)

  async function importFile(f: File) {
    try {
      const ar = decodeArchive(await f.text())
      if (!ar.themes.length) return toast('That file has no themes in it.')
      addThemes(ar.themes)
      setT(ar.themes[0])
      toast(`Imported ${ar.themes.length} theme${ar.themes.length === 1 ? '' : 's'}`)
    } catch (e) { toast(e instanceof ImportError ? e.message : "That file isn't a VELORA appearance file.") }
  }

  return <div className="wrap" style={{ paddingTop: 34, paddingBottom: 60 }}>
    <div className="eyebrow">Theme Studio</div>
    <h1 className="h2">Make a theme. Take it to your phone.</h1>
    <p className="muted" style={{ maxWidth: 640 }}>Themes export as VELORA appearance files (<code>velora.appearance</code>, version 1), the format Custom Theme Studio uses in the iOS and Android apps.</p>

    <div className="split" style={{ marginTop: 26 }}>
      <div className="panel" style={{ padding: 20, minWidth: 0 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn small primary" onClick={() => { upsertTheme(sanitiseTheme(t)); toast(isSaved ? 'Saved' : 'Saved to My Themes') }}>{isSaved ? 'Save' : 'Save to My Themes'}</button>
          <button className="btn small" onClick={() => { const c = { ...structuredClone(t), id: uuid(), name: `${t.name} Copy` }; upsertTheme(c); setT(c); toast('Duplicated') }}>Duplicate</button>
          <button className="btn small" onClick={() => download(`${t.name.replace(/[^\w -]/g, '')}.velora.json`, encodeArchive([t]))}>Export</button>
          <button className="btn small" onClick={() => file.current?.click()}>Import</button>
          {saved.length > 1 && <button className="btn small" onClick={() => download('My Themes.velora.json', encodeArchive(saved))}>Export all ({saved.length})</button>}
          {isSaved && <button className="btn small" onClick={() => { deleteTheme(t.id); toast('Deleted') }}>Delete</button>}
          <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = '' }} />
        </div>

        <Group title="Start from">
          <div className="gallery" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 10 }}>
            {THEME_TEMPLATES.map((tp, i) => <button key={tp.name} className="tile" style={{ padding: 6 }} onClick={() => setT(themeFromTemplate(i))}>
              <div className="swatch" style={{ background: studioFill({ ...tp, id: '' }), aspectRatio: 1.2 }}><span style={{ position: 'absolute', right: 6, bottom: 6, width: 14, height: 14, borderRadius: 9, background: tp.accent }} /></div>
              <div className="t" style={{ fontSize: 12 }}>{tp.name}</div></button>)}
            {saved.map((s) => <button key={s.id} className="tile" aria-pressed={s.id === t.id} style={{ padding: 6 }} onClick={() => setT(s)}>
              <div className="swatch" style={{ background: studioFill(s), aspectRatio: 1.2 }}><span style={{ position: 'absolute', right: 6, bottom: 6, width: 14, height: 14, borderRadius: 9, background: s.accent }} /></div>
              <div className="t ell" style={{ fontSize: 12 }}>{s.name}</div><div className="s">My theme</div></button>)}
          </div>
        </Group>

        <Group title="Name">
          <input type="text" value={t.name} maxLength={40} aria-label="Theme name" onChange={(e) => edit({ name: e.target.value })}
            style={{ width: '100%', background: 'var(--site-raised)', border: '1px solid var(--site-line)', borderRadius: 10, padding: '9px 12px', color: 'inherit', font: 'inherit' }} />
        </Group>

        <Group title="Background fill">
          <Segmented label="Fill" options={(['solid', 'linear', 'radial', 'mesh'] as ThemeFillKind[]).map((id) => ({ id, title: id === 'mesh' ? 'Mesh (still)' : id[0].toUpperCase() + id.slice(1) }))}
            value={t.fill} onPick={(fill) => edit({ fill })} />
          <div style={{ height: 30, borderRadius: 10, margin: '14px 0', background: studioFill({ ...t, fill: t.fill === 'solid' ? 'solid' : 'linear', angle: 0 }), border: '1px solid var(--site-line)' }} />
          <div style={{ display: 'grid', gap: 12 }}>
            {t.stops.map((s, i) => <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <Colour label={`Stop ${i + 1}`} value={s.hex} onChange={(hex) => edit({ stops: t.stops.map((x, j) => (j === i ? { ...x, hex } : x)) })} />
              <div style={{ flex: 1, minWidth: 140 }}><Slider label="Position" value={s.location} min={0} max={1} step={0.01} fmt={(v) => `${Math.round(v * 100)}%`}
                onChange={(location) => edit({ stops: t.stops.map((x, j) => (j === i ? { ...x, location } : x)) })} /></div>
              <button className="btn small" disabled={t.stops.length <= STOP_RANGE[0]} onClick={() => edit({ stops: t.stops.filter((_, j) => j !== i) })} aria-label={`Remove stop ${i + 1}`}>Remove</button>
            </div>)}
            <button className="btn small" style={{ justifySelf: 'start' }} disabled={t.stops.length >= STOP_RANGE[1]}
              onClick={() => edit({ stops: [...t.stops, { hex: t.stops[t.stops.length - 1].hex, location: 1 }] })}>Add a stop ({t.stops.length}/{STOP_RANGE[1]})</button>
          </div>
          {t.fill === 'linear' && <div style={{ marginTop: 12 }}><Slider label="Direction" value={t.angle} min={0} max={359} step={1} fmt={(v) => `${v}°`} onChange={(angle) => edit({ angle })} /></div>}
          {(t.fill === 'radial' || t.fill === 'mesh') && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
            <Slider label="Centre across" value={t.centerX} min={0} max={1} step={0.01} fmt={(v) => `${Math.round(v * 100)}%`} onChange={(centerX) => edit({ centerX })} />
            <Slider label="Centre down" value={t.centerY} min={0} max={1} step={0.01} fmt={(v) => `${Math.round(v * 100)}%`} onChange={(centerY) => edit({ centerY })} />
          </div>}
        </Group>

        <Group title="Colours">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 14 }}>
            <Colour label="Accent" value={t.accent} onChange={(accent) => edit({ accent })} />
            <Colour label="Primary text" value={t.primaryText} onChange={(primaryText) => edit({ primaryText })} />
            <Colour label="Secondary text" value={t.secondaryText} onChange={(secondaryText) => edit({ secondaryText })} />
            <Colour label="Cards" value={t.card} onChange={(card) => edit({ card })} />
            <Colour label="Surfaces" value={t.surface} onChange={(surface) => edit({ surface })} />
          </div>
          <div style={{ marginTop: 14 }}><Segmented label="Text contrast" options={[{ id: 'automatic', title: 'Automatic' }, { id: 'light', title: 'Light text' }, { id: 'dark', title: 'Dark text' }]}
            value={t.contrast} onPick={(contrast) => edit({ contrast })} /></div>
        </Group>

        <Group title="Surfaces">
          <div style={{ display: 'grid', gap: 12 }}>
            <Slider label="Glass opacity" value={t.glassOpacity} min={0} max={1} step={0.01} fmt={(v) => `${Math.round(v * 100)}%`} onChange={(glassOpacity) => edit({ glassOpacity })} />
            <Slider label="Border strength" value={t.borderIntensity} min={0} max={1} step={0.01} fmt={(v) => `${Math.round(v * 100)}%`} onChange={(borderIntensity) => edit({ borderIntensity })} />
            <Slider label="Corner radius" value={t.cornerRadius} min={CORNER_RANGE[0]} max={CORNER_RANGE[1]} step={1} fmt={(v) => `${v} pt`} onChange={(cornerRadius) => edit({ cornerRadius })} />
          </div>
        </Group>

        <details style={{ borderTop: '1px solid var(--site-line)', paddingTop: 14 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 700 }}>The file this exports</summary>
          <pre style={{ fontSize: 11.5, background: 'var(--site-raised)', padding: 14, borderRadius: 12, overflow: 'auto', maxHeight: 300, marginTop: 12 }}>{encodeArchive([t])}</pre>
        </details>
      </div>

      <div className="sticky-phone" style={{ display: 'grid', gap: 12, justifyItems: 'center' }}>
        <Phone width={340} nav={nav} label="Theme preview" />
        <div className="chips" role="group" aria-label="Preview screen">
          {(['home', 'library', 'settings'] as Screen[]).map((s) => <button key={s} className="chip" aria-pressed={screen === s} onClick={() => { setScreen(s); setNav((n) => ({ ...n, screen: s, player: false, n: n.n + 1 })) }}>{s[0].toUpperCase() + s.slice(1)}</button>)}
        </div>
      </div>
    </div>
  </div>
}
