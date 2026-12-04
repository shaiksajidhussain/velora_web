// Explore, Search, Library (six presentations), Radio, Profile and Settings.
import { useState, type CSSProperties, type ReactNode } from 'react'
import { usePhone } from './context'
import { Art, Row, ScreenTitle } from './parts'
import { Icon } from './Icon'
import { cover, itemArt, portrait } from '../demo/artwork'
import { ARTISTS, HOME_FEED, TRACKS, fmt, type Item } from '../demo/content'
import { playTrack, setAudio, usePlayer } from '../engine/player'
import { BACKGROUNDS, HOME_STYLES, LIBRARY_STYLES, PLAYER_STYLES, THEMES, type LibraryAppearance } from '../engine/definitions'

const sub: CSSProperties = { fontSize: 12, color: 'var(--text2)', marginTop: 2 }
const ttl: CSSProperties = { fontSize: 14, fontWeight: 600, color: 'var(--text)' }

function useTap() {
  const { still } = usePhone()
  return (id: string) => (still ? undefined : () => playTrack(id))
}

function SongRow({ id, n, right }: { id: string; n?: number; right?: ReactNode }) {
  const tap = useTap()
  const t = TRACKS.find((x) => x.id === id)!
  return <button className="pbtn" onClick={tap(id)} style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '7px 18px', textAlign: 'left' }}>
    {n !== undefined && <span style={{ width: 18, fontSize: 13, color: 'var(--text3)', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{n}</span>}
    <Art src={cover(id)} size={44} radius={6} />
    <div style={{ flex: 1, minWidth: 0 }}><div className="ell" style={ttl}>{t.title}</div><div className="ell" style={sub}>{t.artist} · {t.album}</div></div>
    {right ?? <Icon name="more" size={18} color="var(--text3)" />}
  </button>
}

// MARK: Explore

const GENRES: [string, string][] = [['Pop', '#E8467C'], ['Indie', '#3D7BF2'], ['Electronic', '#7C4DFF'], ['Hip-Hop', '#F2994A'], ['Jazz', '#1E9E8A'],
  ['Classical', '#8A6420'], ['Focus', '#2B4C7E'], ['Chill', '#4FD4E8'], ['Workout', '#E5484D'], ['Sleep', '#3E3A78'], ['Folk', '#6E8B3D'], ['Soul', '#B5462F']]

export function Explore() {
  const tap = useTap()
  return <>
    <ScreenTitle title="Explore" sub="New releases, charts and moods" />
    <div style={{ display: 'flex', gap: 8, padding: '8px 18px 4px' }}>
      {['New releases', 'Charts', 'Moods & genres'].map((c, i) => <span key={c} style={{ padding: '7px 12px', borderRadius: 99, fontSize: 12.5, fontWeight: 600,
        background: i === 0 ? 'var(--accent)' : 'var(--card)', color: i === 0 ? 'var(--canvas)' : 'var(--text)' }}>{c}</span>)}
    </div>
    <div style={{ padding: '18px 18px 10px', fontSize: 20, fontWeight: 700, color: 'var(--text)' }}>New Releases</div>
    <Row>{TRACKS.slice(6).map((t) => <button key={t.id} className="pbtn" onClick={tap(t.id)} style={{ width: 150, flex: 'none', textAlign: 'left' }}>
      <Art src={cover(t.id)} radius={10} /><div className="ell" style={{ ...ttl, marginTop: 7 }}>{t.album}</div><div className="ell" style={sub}>{t.artist}</div></button>)}</Row>
    <div style={{ padding: '20px 18px 6px', fontSize: 20, fontWeight: 700, color: 'var(--text)' }}>Top Songs</div>
    {TRACKS.slice(0, 5).map((t, i) => <SongRow key={t.id} id={t.id} n={i + 1} />)}
    <div style={{ padding: '20px 18px 10px', fontSize: 20, fontWeight: 700, color: 'var(--text)' }}>Moods & Genres</div>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: '0 18px' }}>
      {GENRES.map(([g, c]) => <div key={g} style={{ height: 64, borderRadius: 12, background: `linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 55%, #000))`, padding: 12, color: '#fff', fontWeight: 700, fontSize: 15 }}>{g}</div>)}
    </div>
  </>
}

// MARK: Search

export function Search() {
  const { still, a } = usePhone()
  const [q, setQ] = useState(still ? '' : '')
  const [focus, setFocus] = useState(false)
  const query = q.trim().toLowerCase()
  const hits = TRACKS.filter((t) => [t.title, t.artist, t.album].some((s) => s.toLowerCase().includes(query)))
  const artists = ARTISTS.filter((x) => x.name.toLowerCase().includes(query))
  return <>
    <div style={{ padding: '14px 18px 4px', fontSize: 17, fontWeight: 700, color: 'var(--text)', textAlign: a.platform === 'ios' ? 'center' : 'left' }}>Search</div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 18px' }}>
      <label style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px', height: 44, borderRadius: a.platform === 'ios' ? 12 : 99, background: 'var(--card)', color: 'var(--text2)' }}>
        <Icon name="search" size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} disabled={still}
          placeholder="Artists, Songs, Lyrics and More" aria-label="Search the demo library" style={{ flex: 1, minWidth: 0, background: 'none', border: 0, outline: 'none', color: 'var(--text)', fontSize: 15 }} />
      </label>
      {(focus || q) && <button className="pbtn" onMouseDown={(e) => e.preventDefault()} onClick={() => { setQ(''); (document.activeElement as HTMLElement)?.blur() }} style={{ color: 'var(--accent)', fontSize: 15 }}>Cancel</button>}
    </div>
    {!query ? <>
      <div style={{ padding: '34px 30px', textAlign: 'center', color: 'var(--text2)', fontSize: 15 }}>Search millions of songs on VELORA Music.</div>
      <div style={{ padding: '0 18px 8px', fontSize: 13, fontWeight: 700, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: 1 }}>Try</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '0 18px' }}>
        {['Glass Harbour', 'Odessa', 'Afterlight', 'Bloom', 'Neon'].map((s) => <button key={s} className="pbtn" disabled={still} onClick={() => setQ(s)}
          style={{ padding: '7px 12px', borderRadius: 99, background: 'var(--card)', color: 'var(--text)', fontSize: 13 }}>{s}</button>)}
      </div>
    </> : <>
      {artists.length > 0 && <Row style={{ padding: '10px 18px' }}>{artists.map((x) => <div key={x.id} style={{ width: 90, textAlign: 'center' }}>
        <Art src={portrait(x.id)} round /><div className="ell" style={{ ...ttl, marginTop: 6, fontSize: 12.5 }}>{x.name}</div><div style={{ ...sub, fontSize: 11 }}>Artist</div></div>)}</Row>}
      <div style={{ padding: '10px 18px 4px', fontSize: 13, fontWeight: 700, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: 1 }}>Songs</div>
      {hits.length ? hits.map((t) => <SongRow key={t.id} id={t.id} right={<span style={sub}>{fmt(t.duration)}</span>} />)
        : <div style={{ padding: 30, textAlign: 'center', color: 'var(--text2)' }}>No results for “{q}” in this demo.</div>}
    </>}
  </>
}

// MARK: Library

const LIB_ITEMS: Item[] = [...HOME_FEED[3].items, ...HOME_FEED[4].items, ...HOME_FEED[5].items.slice(0, 3)]
const PINNED = ['Liked Songs', 'Downloads', 'Recently Added']

function LibraryHead() {
  return <>
    <ScreenTitle title="Library" />
    <div className="hscroll" style={{ display: 'flex', gap: 8, padding: '6px 18px 8px', overflowX: 'auto' }}>
      {['Playlists', 'Albums', 'Artists', 'Songs', 'Downloaded'].map((c, i) => <span key={c} style={{ flex: 'none', padding: '6px 12px', borderRadius: 99, fontSize: 12.5, fontWeight: 600,
        border: '1px solid var(--hairline)', background: i === 0 ? 'var(--text)' : 'transparent', color: i === 0 ? 'var(--canvas)' : 'var(--text)' }}>{c}</span>)}
    </div>
  </>
}

function Library({ style }: { style: LibraryAppearance }) {
  const { r } = usePhone()
  const tap = useTap()
  const liked = usePlayer((s) => s.liked.length)
  const pinned = <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, padding: '6px 18px 4px' }}>
    {PINNED.map((p, i) => <div key={p} style={{ borderRadius: 14, padding: 10, height: 76, background: i === 0 ? 'linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 40%, #000))' : 'var(--card)',
      color: i === 0 ? '#fff' : 'var(--text)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <Icon name={['heart', 'download', 'clock'][i]} size={18} /><div style={{ fontSize: 12, fontWeight: 700 }}>{p}{i === 0 && <div style={{ fontWeight: 500, opacity: 0.8 }}>{liked} songs</div>}</div></div>)}
  </div>
  const glassCard = (rich: boolean): CSSProperties => ({ borderRadius: 18, overflow: 'hidden', background: rich ? 'rgba(255,255,255,.08)' : r.glass,
    backdropFilter: 'blur(18px) saturate(1.4)', border: '1px solid rgba(255,255,255,.16)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.2)' })
  switch (style) {
    case 'index':
      return <><LibraryHead />{LIB_ITEMS.map((it, i) => <button key={it.id + i} className="pbtn" onClick={tap(it.track)} style={{ display: 'flex', gap: 12, alignItems: 'center', width: '100%', padding: '6px 18px', textAlign: 'left', borderTop: i ? '1px solid var(--hairline)' : 'none' }}>
        <span style={{ width: 22, fontSize: 12, color: 'var(--text3)', fontVariantNumeric: 'tabular-nums' }}>{String(i + 1).padStart(2, '0')}</span>
        <div style={{ flex: 1, minWidth: 0 }}><div className="ell" style={ttl}>{it.title}</div><div className="ell" style={{ ...sub, fontSize: 11 }}>{it.subtitle}</div></div>
        <Art src={itemArt(it)} size={30} radius={4} /></button>)}</>
    case 'posterWall':
      return <><LibraryHead /><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, padding: '4px 18px' }}>
        {LIB_ITEMS.map((it, i) => <button key={it.id + i} className="pbtn" onClick={tap(it.track)} style={{ position: 'relative', aspectRatio: '2 / 3', borderRadius: 6, overflow: 'hidden', boxShadow: '0 12px 24px rgba(0,0,0,.4)' }}>
          <img src={itemArt(it)} alt="" loading="lazy" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          <div style={{ position: 'absolute', inset: 'auto 0 0 0', padding: '40px 10px 10px', background: 'linear-gradient(transparent, rgba(0,0,0,.85))', color: '#fff', textAlign: 'left' }}>
            <div style={{ fontSize: 9, letterSpacing: 2, opacity: 0.7 }}>NOW SHOWING</div><div className="ell" style={{ fontWeight: 800, fontSize: 15, textTransform: 'uppercase' }}>{it.title}</div></div>
        </button>)}</div></>
    case 'mosaicFlow':
      return <><LibraryHead /><div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2, gridAutoFlow: 'dense' }}>
        {LIB_ITEMS.map((it, i) => <button key={it.id + i} className="pbtn" onClick={tap(it.track)} style={{ gridColumn: i % 5 === 0 ? 'span 2' : undefined, gridRow: i % 5 === 0 ? 'span 2' : undefined, aspectRatio: 1 }}>
          <img src={itemArt(it)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /></button>)}</div></>
    case 'auroraGlass':
    case 'liquidGlass': {
      const aurora = style === 'auroraGlass'
      return <div style={{ position: 'relative' }}>
        {aurora && <div style={{ position: 'absolute', inset: '-120px 0 0 0', zIndex: -1, background: 'radial-gradient(60% 40% at 20% 10%, rgba(110,231,183,.45), transparent), radial-gradient(50% 40% at 90% 30%, rgba(143,179,255,.4), transparent), radial-gradient(60% 40% at 40% 70%, rgba(191,148,255,.35), transparent)' }} />}
        <LibraryHead />{pinned}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, padding: '12px 18px' }}>
          {LIB_ITEMS.map((it, i) => <button key={it.id + i} className="pbtn" onClick={tap(it.track)} style={{ ...glassCard(aurora), padding: 8, textAlign: 'left', position: 'relative' }}>
            <Art src={itemArt(it)} radius={12} />
            <div className="ell" style={{ ...ttl, marginTop: 7, fontSize: 13 }}>{it.title}</div><div className="ell" style={{ ...sub, fontSize: 11 }}>{it.subtitle}</div>
            {!aurora && <div style={{ position: 'absolute', inset: 0, borderRadius: 18, background: 'linear-gradient(115deg, transparent 30%, rgba(255,255,255,.18) 45%, transparent 60%)', pointerEvents: 'none' }} />}
          </button>)}
        </div>
      </div>
    }
    default:
      return <><LibraryHead />{pinned}
        <div style={{ padding: '16px 18px 6px', fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>Pinned</div>
        <Row>{LIB_ITEMS.slice(0, 5).map((it, i) => <button key={it.id + i} className="pbtn" onClick={tap(it.track)} style={{ width: 130, flex: 'none', textAlign: 'left' }}>
          <Art src={itemArt(it)} radius={10} /><div className="ell" style={{ ...ttl, marginTop: 6, fontSize: 13 }}>{it.title}</div></button>)}</Row>
        <div style={{ padding: '16px 18px 6px', fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>Recently Added</div>
        {LIB_ITEMS.slice(5).map((it, i) => <button key={it.id + i} className="pbtn" onClick={tap(it.track)} style={{ display: 'flex', gap: 12, alignItems: 'center', width: '100%', padding: '6px 18px', textAlign: 'left' }}>
          <Art src={itemArt(it)} size={52} radius={8} /><div style={{ flex: 1, minWidth: 0 }}><div className="ell" style={ttl}>{it.title}</div><div className="ell" style={sub}>{it.subtitle}</div></div></button>)}
      </>
  }
}

export function LibraryScreen() {
  const { a } = usePhone()
  return <Library style={a.library} />
}

// MARK: Radio (Android's fourth tab)

export function Radio() {
  const tap = useTap()
  const stations = [...HOME_FEED[1].items, ...HOME_FEED[2].items]
  return <>
    <ScreenTitle title="Radio" sub="Stations that never run out" />
    {stations.map((it) => <button key={it.id} className="pbtn" onClick={tap(it.track)} style={{ display: 'flex', gap: 14, alignItems: 'center', margin: '10px 18px 0', padding: 10, borderRadius: 18, background: 'var(--card)', width: 'calc(100% - 36px)', textAlign: 'left' }}>
      <div style={{ position: 'relative' }}><Art src={itemArt(it)} size={64} radius={14} /><span style={{ position: 'absolute', right: -4, bottom: -4, width: 24, height: 24, borderRadius: 99, display: 'grid', placeItems: 'center', background: 'var(--accent)', color: 'var(--canvas)' }}><Icon name="radio" size={14} /></span></div>
      <div style={{ minWidth: 0 }}><div className="ell" style={ttl}>{it.title}</div><div className="ell" style={sub}>{it.subtitle}</div></div>
    </button>)}
  </>
}

// MARK: Profile and Settings

export function Profile() {
  const { go, still } = usePhone()
  const liked = usePlayer((s) => s.liked.length)
  return <>
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px' }}>
      <button className="pbtn" aria-label="Back" onClick={still ? undefined : () => go('home')} style={{ width: 36, height: 36, color: 'var(--accent)' }}><Icon name="chevronLeft" size={22} /></button>
    </div>
    <div style={{ textAlign: 'center', padding: '6px 18px 0' }}>
      <div style={{ width: 96, height: 96, borderRadius: 99, margin: '0 auto', display: 'grid', placeItems: 'center', fontSize: 38, fontWeight: 700, color: '#fff',
        background: 'linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 30%, #000))' }}>G</div>
      <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--text)', marginTop: 12 }}>Guest Listener</div>
      <div style={sub}>Demo profile · not signed in</div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 30, marginTop: 16 }}>
        {[[String(liked), 'Liked'], ['12', 'Playlists'], ['8', 'Following']].map(([n, l]) => <div key={l}><div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)' }}>{n}</div><div style={{ ...sub, fontSize: 11 }}>{l}</div></div>)}
      </div>
    </div>
    <div style={{ padding: '22px 18px 8px', fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>Replay 26</div>
    <div style={{ margin: '0 18px', borderRadius: 20, padding: 16, background: 'linear-gradient(135deg, #2a1550, #b0306a)', color: '#fff' }}>
      <div style={{ fontSize: 12, opacity: 0.8, letterSpacing: 1 }}>DEMO STATISTICS</div>
      <div style={{ fontSize: 26, fontWeight: 800, marginTop: 2 }}>Your top artist</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10 }}><Art src={portrait('a1')} size={54} round /><div><div style={{ fontWeight: 700 }}>Nadia Venn</div><div style={{ fontSize: 12, opacity: 0.8 }}>Sample data for this preview</div></div></div>
    </div>
    <div style={{ padding: '22px 18px 8px', fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>Your Artists</div>
    <Row>{ARTISTS.slice(0, 6).map((x) => <div key={x.id} style={{ width: 84, textAlign: 'center' }}><Art src={portrait(x.id)} round /><div className="ell" style={{ ...ttl, fontSize: 12, marginTop: 5 }}>{x.name}</div></div>)}</Row>
    <button className="pbtn" onClick={still ? undefined : () => go('settings')} style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '22px 18px 0', padding: '14px 16px', borderRadius: 14, background: 'var(--card)', width: 'calc(100% - 36px)', color: 'var(--text)' }}>
      <Icon name="gear" size={20} /><span style={{ flex: 1, textAlign: 'left', fontWeight: 600 }}>Settings</span><Icon name="chevronRight" size={16} color="var(--text3)" />
    </button>
  </>
}

export function Settings() {
  const { a, go, still } = usePhone()
  const audio = usePlayer((s) => s.audio)
  const name = <K extends string>(list: { id: K; title: string }[], k: K) => list.find((x) => x.id === k)?.title ?? k
  const groups: [string, [string, string, string?][]][] = [
    ['Appearance', [['palette', 'Theme', a.theme === 'studio' ? a.studio?.name ?? 'My Theme' : name(THEMES, a.theme)], ['sparkles', 'Background', name(BACKGROUNDS, a.background)],
      ['home', 'Home Layout', name(HOME_STYLES, a.home)], ['play', 'Now Playing', name(PLAYER_STYLES, a.player)], ['library', 'Library', name(LIBRARY_STYLES, a.library)]]],
    ['Playback', [['wave', 'Audio Quality', 'High'], ['sliders', 'Equaliser', 'Off'], ['lyrics', 'Lyrics', 'Synced'], ['clock', 'Sleep Timer', 'Off']]],
    ['Account', [['person', 'YouTube Music', 'Not signed in'], ['bell', 'Notifications'], ['shield', 'Privacy']]],
    ['About', [['info', 'Open Source', 'BitChord · GPL-3.0'], ['person', 'Developer']]],
  ]
  return <>
    <div style={{ display: 'flex', alignItems: 'center', padding: '8px 12px 0' }}>
      <button className="pbtn" aria-label="Back" onClick={still ? undefined : () => go('profile')} style={{ width: 36, height: 36, color: 'var(--accent)' }}><Icon name="chevronLeft" size={22} /></button>
    </div>
    <ScreenTitle title="Settings" />
    {groups.map(([g, rows]) => <div key={g}>
      <div style={{ padding: '18px 30px 6px', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.8, color: 'var(--text2)' }}>{g}</div>
      <div style={{ margin: '0 18px', borderRadius: 14, background: 'var(--card)', overflow: 'hidden' }}>
        {rows.map(([icon, label, value], i) => <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderTop: i ? '1px solid var(--hairline)' : 'none' }}>
          <span style={{ width: 28, height: 28, borderRadius: 7, display: 'grid', placeItems: 'center', background: 'color-mix(in srgb, var(--accent) 20%, transparent)', color: 'var(--accent)' }}><Icon name={icon} size={16} /></span>
          <span style={{ flex: 1, fontSize: 15, color: 'var(--text)' }}>{label}</span>
          {value && <span className="ell" style={{ fontSize: 13.5, color: 'var(--text2)', maxWidth: 140 }}>{value}</span>}
          <Icon name="chevronRight" size={14} color="var(--text3)" />
        </div>)}
        {g === 'Playback' && <label style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderTop: '1px solid var(--hairline)' }}>
          <span style={{ width: 28, height: 28, borderRadius: 7, display: 'grid', placeItems: 'center', background: 'color-mix(in srgb, var(--accent) 20%, transparent)', color: 'var(--accent)' }}><Icon name="volHigh" size={16} /></span>
          <span style={{ flex: 1, fontSize: 15, color: 'var(--text)' }}>Demo sound<div style={{ fontSize: 11, color: 'var(--text2)' }}>Synthesised in your browser</div></span>
          <input type="checkbox" className="switch" checked={audio} disabled={still} onChange={(e) => setAudio(e.target.checked)} />
        </label>}
      </div>
    </div>)}
    <div style={{ height: 20 }} />
  </>
}
