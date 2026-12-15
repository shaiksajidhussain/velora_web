// Real-data screens for VELORA Web: Search, Explore, Library (with the website's six presentations), playlists and artist pages,
// listening statistics, Settings, the track menu, and the Appearance / Theme Studio overlays.
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { usePhone } from '../phone/context'
import { Art, Row, ScreenTitle } from '../phone/parts'
import { Icon } from '../phone/Icon'
import { cover, itemArt, portrait } from './artwork'
import { ARTISTS, HOME_FEED, fmt, itemFor, lyricsState, trackById, upsert, type Item, type Track } from './content'
import { enqueue, playList, playTrack, usePlayer, setShuffle, cycleRepeat, setVolume, toggleLike } from './player'
import { setPrefs, usePrefs, capabilities } from './engine'
import { useLayout } from './desktop'
import { SkelRows } from './skeleton'
import { searchAll, useQuota, regionOptions, setRegion, clearSearchCache, type SearchResult } from './data'
import { addToPlaylist, clearHistory, createPlaylist, deletePlaylist, exportData, importData, removeFromPlaylist, renamePlaylist, storageUsage, useStore, get as store, update } from './store'
import { setNav, toast, useNav, type Detail as DetailT } from './ui'
import { AppearancePanel } from '../site/AppearancePanel'
import { BACKGROUNDS, HOME_STYLES, LIBRARY_STYLES, PLAYER_STYLES, THEMES, type LibraryAppearance } from '../engine/definitions'
import { setAppearance, useAppearance } from '../engine/appearance'

const Studio = lazy(() => import('../site/Studio'))
const sub: CSSProperties = { fontSize: 12, color: 'var(--text2)', marginTop: 2 }
const ttl: CSSProperties = { fontSize: 14, fontWeight: 600, color: 'var(--text)' }
const h2: CSSProperties = { padding: '20px 18px 8px', fontSize: 20, fontWeight: 700, color: 'var(--text)' }
const useTap = () => (id: string) => () => playTrack(id)

export function SongRow({ id, n, ids, i }: { id: string; n?: number; ids?: string[]; i?: number }) {
  const t = trackById(id)
  const fav = usePlayer((s) => s.liked.includes(id))
  const bad = usePlayer((s) => s.bad.includes(id))
  const good = usePlayer((s) => s.good.includes(id))
  return <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '0 6px 0 0', opacity: bad ? 0.55 : 1 }}>
    <button className="pbtn" onClick={() => (ids ? playList(ids, i ?? 0) : playTrack(id))} style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, padding: '7px 8px 7px 18px', textAlign: 'left' }}>
      {n !== undefined && <span style={{ width: 18, fontSize: 13, color: 'var(--text3)', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{n}</span>}
      <Art src={cover(id)} size={46} radius={7} />
      <div style={{ flex: 1, minWidth: 0 }}><div className="ell" style={ttl}>{t.title}</div>
        <div className="ell" style={sub}>{t.artist}{t.duration ? ` · ${fmt(t.duration)}` : ''}{t.provider === 'audius' || t.provider === 'jamendo' || t.provider === 'local' ? ' · Full length' : t.provider === 'youtube' ? ' · Full length' : good ? ' · Full length' : bad ? ' · Full length unavailable' : t.provider === 'jiosaavn' ? ' · Checking full length on play' : ''}</div></div>
    </button>
    {fav && <Icon name="heart" size={14} color="var(--accent)" />}
    <button className="pbtn" aria-label="More" onClick={() => setNav({ menu: id })} style={{ width: 40, height: 40, color: 'var(--text3)' }}><Icon name="more" size={18} /></button>
  </div>
}

const Empty = ({ children }: { children: ReactNode }) => <div style={{ padding: '30px 30px', textAlign: 'center', color: 'var(--text2)', fontSize: 14, lineHeight: 1.45 }}>{children}</div>
const Pill = ({ on, children, onClick }: { on?: boolean; children: ReactNode; onClick: () => void }) => <button className={`play-pill${on ? ' on' : ''}`} onClick={onClick} style={{ flex: 'none' }}>{children}</button>
const Section = ({ title, children }: { title: string; children: ReactNode }) => <div style={{ margin: '0 18px 6px' }}>
  <div style={{ padding: '16px 12px 6px', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.8, color: 'var(--text2)' }}>{title}</div>
  <div style={{ borderRadius: 14, background: 'var(--card)', overflow: 'hidden' }}>{children}</div></div>
const Line = ({ label, value, onClick, children }: { label: string; value?: string; onClick?: () => void; children?: ReactNode }) =>
  <div className={onClick ? 'pbtn' : undefined} role={onClick ? 'button' : undefined} onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderTop: '1px solid var(--hairline)', color: 'var(--text)', fontSize: 15 }}>
    <span style={{ flex: 1 }}>{label}</span>{value && <span className="ell" style={{ fontSize: 13.5, color: 'var(--text2)', maxWidth: 170 }}>{value}</span>}{children}{onClick && <Icon name="chevronRight" size={14} color="var(--text3)" />}</div>

// ---------------------------------------------------------------- Search

const SK = 'velora.play.recentSearches'
const recentSearches = (): string[] => { try { return JSON.parse(localStorage.getItem(SK) ?? '[]') } catch { return [] } }
const pushRecent = (q: string) => { const l = [q, ...recentSearches().filter((x) => x !== q)].slice(0, 8); try { localStorage.setItem(SK, JSON.stringify(l)) } catch { /* full */ } }

export function SearchPage() {
  const nav = useNav()
  const { go } = usePhone()
  const [q, setQ] = useState(nav.seed || '')
  const [filter] = useState<'all' | 'youtube' | 'audius' | 'jiosaavn'>('all')
  const [res, setRes] = useState<SearchResult | null>(null)
  const [busy, setBusy] = useState(false)
  const quota = useQuota()
  const seq = useRef(0)
  useEffect(() => { if (nav.seed) { setQ(nav.seed); setNav({ seed: '' }) } }, [nav.seed])
  useEffect(() => {
    const query = q.trim(); if (query.length < 2) { setRes(null); setBusy(false); return }
    setBusy(true); const my = ++seq.current
    const t = setTimeout(async () => {                       // debounce: one request after typing pauses
      const r = await searchAll(query, filter); if (my !== seq.current) return
      setRes(r); setBusy(false); if (r.youtube.length + r.audius.length + r.jiosaavn.length) pushRecent(query)
    }, 600)
    return () => clearTimeout(t)
  }, [q, filter])
  const list = useMemo(() => [...(res?.jiosaavn ?? []), ...(res?.youtube ?? []), ...(res?.audius ?? [])], [res])
  const ids = list.map((t) => t.id)
  const [view, setView] = useState<'all' | 'songs' | 'albums' | 'artists'>('all')
  // Albums and artists are read from the songs that came back: one card each, with the cover of the first song found for it.
  const { artists, albums } = useMemo(() => {
    const a = new Map<string, { name: string; art: string; n: number }>(), b = new Map<string, { name: string; artist: string; art: string }>()
    for (const t of list) {
      const who = t.artist.split(/,|&| feat\.? | x /i)[0].trim()
      if (who && who.toLowerCase() !== 'unknown artist') { const e = a.get(who.toLowerCase()); if (e) e.n++; else a.set(who.toLowerCase(), { name: who, art: t.id, n: 1 }) }
      if (t.album && t.album.trim() && !b.has(t.album.toLowerCase())) b.set(t.album.toLowerCase(), { name: t.album.trim(), artist: who, art: t.id })
    }
    return { artists: [...a.values()].sort((x, y) => y.n - x.n).slice(0, 12), albums: [...b.values()].slice(0, 12) }
  }, [list])
  return <>
    <div style={{ padding: '14px 18px 4px', fontSize: 17, fontWeight: 700, color: 'var(--text)', textAlign: 'center' }}>Search</div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 18px' }}>
      <label style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px', height: 44, borderRadius: 12, background: 'var(--card)', color: 'var(--text2)' }}>
        <Icon name="search" size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Songs and artists" aria-label="Search music" enterKeyHint="search" autoCapitalize="off" autoCorrect="off"
          style={{ flex: 1, minWidth: 0, background: 'none', border: 0, outline: 'none', color: 'var(--text)', fontSize: 16 }} />
      </label>
      {q && <button className="pbtn" onClick={() => setQ('')} style={{ color: 'var(--accent)', fontSize: 15 }}>Clear</button>}
    </div>
    {q.trim().length < 2 ? <>
      {recentSearches().length > 0 && <><div style={h2}>Recent searches</div><div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '0 18px' }}>
        {recentSearches().map((s) => <Pill key={s} onClick={() => setQ(s)}>{s}</Pill>)}</div></>}
      <div style={h2}>Try</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '0 18px' }}>
        {['Telugu hits', 'Tamil melodies', 'Hindi romantic', 'Korean ballads', 'Lo-fi beats', 'Acoustic covers', 'Classical piano', 'Indie electronic'].map((s) => <Pill key={s} onClick={() => setQ(s)}>{s}</Pill>)}</div>
    </> : <>
      {busy && !res && <SkelRows n={9} />}
      {res && list.length > 0 && <div className="hscroll" style={{ display: 'flex', gap: 8, padding: '2px 18px 6px', overflowX: 'auto' }}>
        {(['all', 'songs', 'albums', 'artists'] as const).map((v) => <Pill key={v} on={view === v} onClick={() => setView(v)}>{v === 'all' ? 'All' : v[0].toUpperCase() + v.slice(1)}</Pill>)}</div>}
      {res && list.length > 0 && (view === 'all' || view === 'songs') && <>
        <div style={h2}>Songs</div>
        {list.map((t, i) => <SongRow key={t.id} id={t.id} ids={ids} i={i} />)}</>}
      {res && albums.length > 0 && (view === 'all' || view === 'albums') && <>
        <div style={h2}>Albums</div>
        <div className="hscroll" style={{ display: 'flex', gap: 12, padding: '0 18px 6px', overflowX: 'auto' }}>
          {albums.map((a) => <button key={a.name} className="pbtn" onClick={() => { setQ(`${a.name} ${a.artist}`); setView('songs') }} style={{ flex: 'none', width: 132, textAlign: 'left', color: 'var(--text)' }}>
            <Art src={cover(a.art)} size={132} radius={12} /><div className="ell" style={{ fontSize: 13, fontWeight: 600, marginTop: 7, width: 132 }}>{a.name}</div><div className="ell" style={{ fontSize: 11, color: 'var(--text2)', width: 132 }}>{a.artist}</div></button>)}</div></>}
      {res && artists.length > 0 && (view === 'all' || view === 'artists') && <>
        <div style={h2}>Artists</div>
        <div className="hscroll" style={{ display: 'flex', gap: 14, padding: '0 18px 6px', overflowX: 'auto' }}>
          {artists.map((a) => <button key={a.name} className="pbtn" onClick={() => setNav({ detail: { kind: 'artist', id: a.name } })} style={{ flex: 'none', width: 92, textAlign: 'center', color: 'var(--text)' }}>
            <Art src={cover(a.art)} size={92} radius={46} /><div className="ell" style={{ fontSize: 13, fontWeight: 600, marginTop: 7, width: 92 }}>{a.name}</div><div style={{ fontSize: 11, color: 'var(--text3)' }}>Artist</div></button>)}</div></>}
      {res && !list.length && !busy && !quota.exhausted && <Empty>No results for “{q}”.</Empty>}
    </>}
    <button style={{ display: 'none' }} onClick={() => go('home')} />
  </>
}

// ---------------------------------------------------------------- Explore / Radio

const MOODS: [string, string, string][] = [['Telugu', '#E8467C', 'Telugu songs'], ['Tamil', '#3D7BF2', 'Tamil songs'], ['Hindi', '#F2994A', 'Hindi songs'], ['Malayalam', '#1E9E8A', 'Malayalam songs'],
  ['K-Pop', '#7C4DFF', 'K-pop'], ['Lo-fi', '#4FD4E8', 'lofi hip hop'], ['Workout', '#E5484D', 'workout music'], ['Focus', '#2B4C7E', 'focus music'], ['Sleep', '#3E3A78', 'sleep music'],
  ['Classical', '#8A6420', 'classical music'], ['Jazz', '#6E8B3D', 'jazz'], ['Soul', '#B5462F', 'soul music']]
function useGoSearch() { const { go } = usePhone(); return (q: string) => { setNav({ seed: q, detail: null }); go('search') } }
export function Explore() {
  const gs = useGoSearch()
  const picks = HOME_FEED[0].items.filter((i) => i.track !== 'ph')
  return <>
    <ScreenTitle title="Explore" sub="Charts, moods and languages" />
    <div style={h2}>Moods & languages</div>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: '0 18px' }}>
      {MOODS.map(([g, c, q]) => <button key={g} className="pbtn" onClick={() => gs(q)} style={{ height: 64, borderRadius: 12, textAlign: 'left', background: `linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 55%, #000))`, padding: 12, color: '#fff', fontWeight: 700, fontSize: 15 }}>{g}</button>)}
    </div>
    <div style={h2}>Trending now</div>
    {picks.length ? picks.slice(0, 10).map((it, i) => <SongRow key={it.id} id={it.track} n={i + 1} ids={picks.map((x) => x.track)} i={i} />) : <SkelRows n={8} />}
  </>
}

// Station artwork: the cover of the first YouTube result for the station name.
// Fetched when a card scrolls into view and remembered on this device.
const stationArt = new Map<string, string>(); const stationKey = 'velora.play.radioArt'
try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(stationKey) || '{}'))) stationArt.set(k, v as string) } catch { /* none saved */ }
const hue = (n: string) => { let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) % 360; return h }
function StationCard({ name, onOpen }: { name: string; onOpen: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  const [img, setImg] = useState(stationArt.get(name) ?? '')
  const h = hue(name)
  useEffect(() => {
    if (img || !ref.current) return
    let live = true
    const io = new IntersectionObserver((e) => {
      if (!e[0].isIntersecting) return; io.disconnect()
      searchAll(name, 'youtube').then((r) => { const t = r.youtube[0]; if (!live || !t) return; const u = cover(t.id); stationArt.set(name, u); try { localStorage.setItem(stationKey, JSON.stringify(Object.fromEntries(stationArt))) } catch { /* full */ } setImg(u) }).catch(() => {})
    }, { rootMargin: '200px' })
    io.observe(ref.current); return () => { live = false; io.disconnect() }
  }, [img, name])
  return <button ref={ref} className="pbtn" onClick={onOpen} aria-label={`${name} radio`}
    style={{ position: 'relative', aspectRatio: '1', borderRadius: 16, overflow: 'hidden', textAlign: 'left', color: '#fff', display: 'block', padding: 0,
      background: `radial-gradient(120% 90% at 20% 0%, hsl(${h} 75% 55%), hsl(${(h + 50) % 360} 70% 28%) 60%, hsl(${(h + 90) % 360} 60% 14%))`, boxShadow: '0 8px 22px #0005' }}>
    {!img && <span className="sk" style={{ position: 'absolute', inset: 0, opacity: 0.35 }} aria-hidden />}
    {img && <img src={img} alt="" loading="lazy" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
    <span style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,.78), rgba(0,0,0,0) 55%)' }} />
    <span style={{ position: 'absolute', top: 10, left: 10, width: 28, height: 28, borderRadius: 99, display: 'grid', placeItems: 'center', background: 'rgba(0,0,0,.4)', backdropFilter: 'blur(8px)' }}><Icon name="radio" size={15} /></span>
    <span style={{ position: 'absolute', left: 12, right: 12, bottom: 11 }}><span style={{ display: 'block', fontSize: 10.5, letterSpacing: 1.2, textTransform: 'uppercase', opacity: 0.8 }}>Radio</span><span style={{ display: 'block', fontSize: 16, fontWeight: 800, lineHeight: 1.15 }}>{name}</span></span>
  </button>
}
const STATIONS = ['Telugu hits', 'Tamil melodies', 'Hindi romantic', 'Malayalam melodies', 'Kannada hits', 'Punjabi beats', 'Bengali classics', 'Marathi hits', 'Bollywood 90s', 'Retro Telugu', 'Devotional bhajans', 'Ghazals', 'Sufi', 'Indie India', 'Lo-fi beats', 'Acoustic covers', 'Workout energy', 'Road trip', 'Chill vibes', 'Party anthems', 'Sleep & calm', 'Focus & study', 'Hip-hop', 'Pop hits', 'Rock classics', 'Jazz evenings', 'EDM drops', 'K-pop']
export function Radio() {
  const gs = useGoSearch()
  return <>
    <ScreenTitle title="Radio" sub="Endless listening from a starting point" />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 14, padding: '10px 18px 24px' }}>
      {STATIONS.map((n) => <StationCard key={n} name={n} onOpen={() => gs(n)} />)}
    </div>
  </>
}

// ---------------------------------------------------------------- Library

const PINNED = ['Liked Songs', 'Downloads', 'Recently Added']

export function LibraryStyled({ style, items: LIB_ITEMS }: { style: LibraryAppearance; items: Item[] }) {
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
      return <>{LIB_ITEMS.map((it, i) => <button key={it.id + i} className="pbtn" onClick={tap(it.track)} style={{ display: 'flex', gap: 12, alignItems: 'center', width: '100%', padding: '6px 18px', textAlign: 'left', borderTop: i ? '1px solid var(--hairline)' : 'none' }}>
        <span style={{ width: 22, fontSize: 12, color: 'var(--text3)', fontVariantNumeric: 'tabular-nums' }}>{String(i + 1).padStart(2, '0')}</span>
        <div style={{ flex: 1, minWidth: 0 }}><div className="ell" style={ttl}>{it.title}</div><div className="ell" style={{ ...sub, fontSize: 11 }}>{it.subtitle}</div></div>
        <Art src={itemArt(it)} size={30} radius={4} /></button>)}</>
    case 'posterWall':
      return <><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, padding: '4px 18px' }}>
        {LIB_ITEMS.map((it, i) => <button key={it.id + i} className="pbtn" onClick={tap(it.track)} style={{ position: 'relative', aspectRatio: '2 / 3', borderRadius: 6, overflow: 'hidden', boxShadow: '0 12px 24px rgba(0,0,0,.4)' }}>
          <img src={itemArt(it)} alt="" loading="lazy" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          <div style={{ position: 'absolute', inset: 'auto 0 0 0', padding: '40px 10px 10px', background: 'linear-gradient(transparent, rgba(0,0,0,.85))', color: '#fff', textAlign: 'left' }}>
            <div style={{ fontSize: 9, letterSpacing: 2, opacity: 0.7 }}>NOW SHOWING</div><div className="ell" style={{ fontWeight: 800, fontSize: 15, textTransform: 'uppercase' }}>{it.title}</div></div>
        </button>)}</div></>
    case 'mosaicFlow':
      return <><div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2, gridAutoFlow: 'dense' }}>
        {LIB_ITEMS.map((it, i) => <button key={it.id + i} className="pbtn" onClick={tap(it.track)} style={{ gridColumn: i % 5 === 0 ? 'span 2' : undefined, gridRow: i % 5 === 0 ? 'span 2' : undefined, aspectRatio: 1 }}>
          <img src={itemArt(it)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /></button>)}</div></>
    case 'auroraGlass':
    case 'liquidGlass': {
      const aurora = style === 'auroraGlass'
      return <div style={{ position: 'relative' }}>
        {aurora && <div style={{ position: 'absolute', inset: '-120px 0 0 0', zIndex: -1, background: 'radial-gradient(60% 40% at 20% 10%, rgba(110,231,183,.45), transparent), radial-gradient(50% 40% at 90% 30%, rgba(143,179,255,.4), transparent), radial-gradient(60% 40% at 40% 70%, rgba(191,148,255,.35), transparent)' }} />}
        {pinned}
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
      return <>{pinned}
        <div style={{ padding: '16px 18px 6px', fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>Pinned</div>
        <Row>{LIB_ITEMS.slice(0, 5).map((it, i) => <button key={it.id + i} className="pbtn" onClick={tap(it.track)} style={{ width: 130, flex: 'none', textAlign: 'left' }}>
          <Art src={itemArt(it)} radius={10} /><div className="ell" style={{ ...ttl, marginTop: 6, fontSize: 13 }}>{it.title}</div></button>)}</Row>
        <div style={{ padding: '16px 18px 6px', fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>Recently Added</div>
        {LIB_ITEMS.slice(5).map((it, i) => <button key={it.id + i} className="pbtn" onClick={tap(it.track)} style={{ display: 'flex', gap: 12, alignItems: 'center', width: '100%', padding: '6px 18px', textAlign: 'left' }}>
          <Art src={itemArt(it)} size={52} radius={8} /><div style={{ flex: 1, minWidth: 0 }}><div className="ell" style={ttl}>{it.title}</div><div className="ell" style={sub}>{it.subtitle}</div></div></button>)}
      </>
  }
}


const asItems = (ids: string[]): Item[] => ids.map((id) => itemFor(trackById(id)))
export function LibraryPage() {
  const { a } = usePhone()
  const playlists = useStore((d) => d.playlists)
  const favs = useStore((d) => d.favourites)
  const hist = useStore((d) => d.history)
  const layout = useLayout()
  const [tab, setTab] = useState<'Playlists' | 'Liked' | 'Recent'>('Playlists')
  const recentIds = useMemo(() => hist.map((h) => h.id).filter((x, i, l) => l.indexOf(x) === i).slice(0, 60), [hist])
  const [name, setName] = useState('')
  const items = asItems(tab === 'Liked' ? favs : recentIds)
  return <>
    <ScreenTitle title="Library" sub="Saved on this device" />
    <div className="hscroll" style={{ display: 'flex', gap: 8, padding: '6px 18px 8px', overflowX: 'auto' }}>
      {(['Playlists', 'Liked', 'Recent'] as const).map((c) => <Pill key={c} on={tab === c} onClick={() => setTab(c)}>{c}</Pill>)}
    </div>
    {tab === 'Playlists' ? <>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) { createPlaylist(name); setName(''); toast('Playlist created') } }} style={{ display: 'flex', gap: 8, padding: '4px 18px 10px' }}>
        <input className="play-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="New playlist name" />
        <button className="play-pill on" type="submit" style={{ flex: 'none' }}>Create</button></form>
      <button className="pbtn" onClick={() => setNav({ detail: { kind: 'liked', id: 'liked' } })} style={{ display: 'flex', gap: 12, alignItems: 'center', width: '100%', padding: '8px 18px', textAlign: 'left', color: 'var(--text)' }}>
        <span style={{ width: 52, height: 52, borderRadius: 8, display: 'grid', placeItems: 'center', background: 'linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 40%, #000))', color: '#fff' }}><Icon name="heart" size={22} /></span>
        <div><div style={ttl}>Liked Songs</div><div style={sub}>{favs.length} songs</div></div></button>
      {playlists.map((p) => <button key={p.id} className="pbtn" onClick={() => setNav({ detail: { kind: 'playlist', id: p.id } })} style={{ display: 'flex', gap: 12, alignItems: 'center', width: '100%', padding: '8px 18px', textAlign: 'left', color: 'var(--text)' }}>
        {p.ids[0] ? <Art src={cover(p.ids[0])} size={52} radius={8} /> : <span style={{ width: 52, height: 52, borderRadius: 8, background: 'var(--card)', display: 'grid', placeItems: 'center' }}><Icon name="library" size={22} /></span>}
        <div><div style={ttl}>{p.name}</div><div style={sub}>{p.ids.length} songs</div></div></button>)}
      {!playlists.length && <Empty>Create a playlist, then add songs from any song’s ⋯ menu.</Empty>}
    </> : items.length ? <LibraryStyled style={(layout === 'phone' ? a.library : 'index') as LibraryAppearance} items={items} />
      : <Empty>{tab === 'Liked' ? 'Songs you like appear here.' : 'Songs you play appear here.'}</Empty>}
  </>
}

// ---------------------------------------------------------------- Detail pages

export function Detail({ d }: { d: NonNullable<DetailT> }) {
  const playlists = useStore((s) => s.playlists)
  const favs = useStore((s) => s.favourites)
  const hist = useStore((s) => s.history)
  const [artistRes, setArtistRes] = useState<Track[] | null>(null)
  const pl = d.kind === 'playlist' ? playlists.find((p) => p.id === d.id) : undefined
  useEffect(() => {
    if (d.kind !== 'artist') return
    let live = true; setArtistRes(null)
    searchAll(d.id).then((r) => { if (live) setArtistRes([...r.youtube, ...r.audius].filter((t) => t.artist.toLowerCase().includes(d.id.toLowerCase().slice(0, 6)) || true)) })
    return () => { live = false }
  }, [d.kind, d.id])
  const ids = d.kind === 'liked' ? favs : d.kind === 'history' ? hist.map((h) => h.id).filter((x, i, l) => l.indexOf(x) === i) : d.kind === 'playlist' ? pl?.ids ?? [] : (artistRes ?? []).map((t) => t.id)
  const title = d.kind === 'liked' ? 'Liked Songs' : d.kind === 'history' ? 'Listening history' : d.kind === 'playlist' ? pl?.name ?? 'Playlist' : d.id
  return <>
    <div style={{ display: 'flex', alignItems: 'center', padding: '4px 10px 0' }}>
      <button className="pbtn" aria-label="Back" onClick={() => setNav({ detail: null })} style={{ width: 40, height: 40, color: 'var(--accent)' }}><Icon name="chevronLeft" size={22} /></button></div>
    <ScreenTitle title={title} sub={d.kind === 'artist' ? 'Songs matching this artist' : `${ids.length} songs`} />
    <div style={{ display: 'flex', gap: 8, padding: '8px 18px 10px' }}>
      <button className="play-pill on" disabled={!ids.length} onClick={() => playList(ids, 0)}>Play</button>
      <button className="play-pill" disabled={!ids.length} onClick={() => { setShuffle(true); playList(ids, Math.floor(Math.random() * ids.length)) }}>Shuffle</button>
      {pl && <button className="play-pill" onClick={() => { const n = prompt('Rename playlist', pl.name); if (n) renamePlaylist(pl.id, n) }}>Rename</button>}
      {pl && <button className="play-pill" onClick={() => { if (confirm('Delete this playlist?')) { deletePlaylist(pl.id); setNav({ detail: null }) } }}>Delete</button>}
    </div>
    {d.kind === 'artist' && !artistRes && <SkelRows n={8} />}
    {ids.map((id, i) => <SongRow key={id + i} id={id} ids={ids} i={i} />)}
    {!ids.length && d.kind !== 'artist' && <Empty>Nothing here yet.</Empty>}
  </>
}

// ---------------------------------------------------------------- Profile (listening statistics)

const dayKey = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)
export function Profile() {
  const { go } = usePhone()
  const listenMs = useStore((d) => d.listenMs); const trackMs = useStore((d) => d.trackMs); const meta = useStore((d) => d.meta)
  const favs = useStore((d) => d.favourites.length); const pls = useStore((d) => d.playlists.length); const hist = useStore((d) => d.history)
  const week = Array.from({ length: 7 }, (_, i) => ({ k: dayKey(6 - i), ms: listenMs[dayKey(6 - i)] ?? 0 }))
  const maxMs = Math.max(1, ...week.map((w) => w.ms))
  const total = Object.values(listenMs).reduce((a, b) => a + b, 0)
  const top = Object.entries(trackMs).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const byArtist = new Map<string, number>(); for (const [id, ms] of Object.entries(trackMs)) { const n = (meta[id]?.artist ?? '').split(',')[0].trim(); if (n) byArtist.set(n, (byArtist.get(n) ?? 0) + ms) }
  const topArtists = [...byArtist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
  const mins = (ms: number) => ms >= 36e5 ? `${(ms / 36e5).toFixed(1)} h` : `${Math.round(ms / 6e4)} min`
  let streak = 0; while (streak < 365 && (listenMs[dayKey(streak)] ?? 0) > 0) streak++
  return <>
    <div style={{ display: 'flex', alignItems: 'center', padding: '4px 10px 0' }}>
      <button className="pbtn" aria-label="Back" onClick={() => go('home')} style={{ width: 40, height: 40, color: 'var(--accent)' }}><Icon name="chevronLeft" size={22} /></button></div>
    <ScreenTitle title="You" sub="Everything stays on this device" />
    <div style={{ display: 'flex', justifyContent: 'center', gap: 30, margin: '10px 0 4px' }}>
      {[[String(favs), 'Liked'], [String(pls), 'Playlists'], [String(hist.length), 'Plays']].map(([n, l]) => <div key={l} style={{ textAlign: 'center' }}><div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{n}</div><div style={sub}>{l}</div></div>)}</div>
    <div style={h2}>Listening time</div>
    <div style={{ margin: '0 18px', borderRadius: 20, padding: 16, background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent) 55%, #000), color-mix(in srgb, var(--accent) 20%, #000))', color: '#fff' }}>
      <div style={{ fontSize: 28, fontWeight: 800 }}>{mins(total)}</div><div style={{ fontSize: 12, opacity: 0.8 }}>total · {streak}-day streak</div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 70, marginTop: 14 }}>
        {week.map((w) => <div key={w.k} style={{ flex: 1, textAlign: 'center', fontSize: 10, opacity: 0.9 }}><div style={{ height: Math.max(3, (w.ms / maxMs) * 54), background: '#fff', opacity: w.ms ? 0.9 : 0.25, borderRadius: 4 }} />{new Date(w.k + 'T12:00').toLocaleDateString(undefined, { weekday: 'narrow' })}</div>)}</div></div>
    <div style={h2}>Top songs</div>
    {top.length ? top.map(([id, ms], i) => meta[id] ? <div key={id}><SongRow id={id} n={i + 1} /><div style={{ ...sub, margin: '-6px 0 4px 96px' }}>{mins(ms)}</div></div> : null) : <Empty>Play some music and your top songs show up here.</Empty>}
    <div style={h2}>Top artists</div>
    {topArtists.length ? topArtists.map(([n, ms], i) => <div key={n} style={{ display: 'flex', gap: 12, padding: '6px 18px', color: 'var(--text)' }}><span style={{ width: 18, color: 'var(--text3)', textAlign: 'right' }}>{i + 1}</span><span style={{ flex: 1, fontWeight: 600 }}>{n}</span><span style={sub}>{mins(ms)}</span></div>) : <Empty>No artists yet.</Empty>}
    <button className="pbtn" onClick={() => setNav({ detail: { kind: 'history', id: 'history' } })} style={{ display: 'flex', margin: '22px 18px 0', padding: '14px 16px', borderRadius: 14, background: 'var(--card)', width: 'calc(100% - 36px)', color: 'var(--text)', alignItems: 'center' }}>
      <span style={{ flex: 1, textAlign: 'left', fontWeight: 600 }}>Listening history</span><Icon name="chevronRight" size={16} color="var(--text3)" /></button>
    <button className="pbtn" onClick={() => go('settings')} style={{ display: 'flex', margin: '10px 18px 0', padding: '14px 16px', borderRadius: 14, background: 'var(--card)', width: 'calc(100% - 36px)', color: 'var(--text)', alignItems: 'center' }}>
      <span style={{ flex: 1, textAlign: 'left', fontWeight: 600 }}>Settings</span><Icon name="chevronRight" size={16} color="var(--text3)" /></button>
  </>
}

// ---------------------------------------------------------------- Settings

export function SettingsPage() {
  const { go } = usePhone()
  const a = useAppearance()
  const s = useStore((d) => d.settings)
  const q = useQuota()
  const shuffle = usePlayer((p) => p.shuffle), repeat = usePlayer((p) => p.repeat), volume = usePlayer((p) => p.volume)
  const ep = usePrefs(); const cap = capabilities()
  const file = useRef<HTMLInputElement>(null)
  const name = <K extends string>(list: { id: K; title: string }[], k: K) => list.find((x) => x.id === k)?.title ?? k
  const [usage, setUsage] = useState(0); useEffect(() => { setUsage(storageUsage()) }, [])
  const download = () => { const b = new Blob([exportData()], { type: 'application/json' }); const u = URL.createObjectURL(b); const l = document.createElement('a'); l.href = u; l.download = 'velora-web-backup.json'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 4000) }
  return <>
    <div style={{ display: 'flex', alignItems: 'center', padding: '4px 10px 0' }}>
      <button className="pbtn" aria-label="Back" onClick={() => go('profile')} style={{ width: 40, height: 40, color: 'var(--accent)' }}><Icon name="chevronLeft" size={22} /></button></div>
    <ScreenTitle title="Settings" />
    <Section title="Appearance">
      <Line label="Appearance Studio" value={`${name(THEMES, a.theme)} · ${name(HOME_STYLES, a.home)}`} onClick={() => setNav({ overlay: 'appearance' })} />
      <Line label="Custom Theme Studio" onClick={() => setNav({ overlay: 'studio' })} />
      <Line label="Background" value={name(BACKGROUNDS, a.background)} onClick={() => setNav({ overlay: 'appearance' })} />
      <Line label="Now Playing" value={name(PLAYER_STYLES, a.player)} onClick={() => setNav({ overlay: 'appearance' })} />
      <Line label="Library" value={name(LIBRARY_STYLES, a.library)} onClick={() => setNav({ overlay: 'appearance' })} />
      <Line label="Platform look" value={a.platform === 'ios' ? 'iOS' : 'Android'}><button className="play-pill" onClick={() => setAppearance({ platform: a.platform === 'ios' ? 'android' : 'ios' })}>Switch</button></Line>
    </Section>
    <Section title="Playback">
      <Line label="Shuffle"><input type="checkbox" className="switch" checked={shuffle} onChange={(e) => setShuffle(e.target.checked)} /></Line>
      <Line label="Repeat" value={repeat === 'off' ? 'Off' : repeat === 'all' ? 'All' : 'One'} onClick={cycleRepeat} />
      <Line label="Volume (audio sources)"><input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(+e.target.value)} /></Line>
      <Line label="Enhanced audio" value={cap.webAudio ? (ep.enhanced ? 'On: crossfade and equaliser' : 'Off: best for the lock screen') : 'Not supported here'}><input type="checkbox" className="switch" checked={ep.enhanced} disabled={!cap.webAudio} onChange={(e) => setPrefs({ enhanced: e.target.checked })} /></Line>
      <Line label="Crossfade" value={ep.crossfade ? `${ep.crossfade} s` : 'Off'}><input type="range" min={0} max={12} step={1} value={ep.crossfade} disabled={!cap.webAudio || (!ep.enhanced && !cap.elementVolume)} onChange={(e) => setPrefs({ crossfade: +e.target.value })} /></Line>
      <Line label="Equaliser"><select value={ep.eq} disabled={!ep.enhanced} onChange={(e) => setPrefs({ eq: e.target.value as any })} style={{ background: 'var(--elevated)', color: 'var(--text)', border: '1px solid var(--hairline)', borderRadius: 8, padding: 6, fontSize: 14 }}>
        {[['off', 'Off'], ['bass', 'Bass boost'], ['vocal', 'Vocal'], ['treble', 'Treble boost'], ['flat-boost', 'Loudness']].map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Line>
      <Line label="Full-length fallback" value="Exact match in YouTube’s visible player" />
    </Section>
    <Section title="Music providers">
      <Line label="Indian catalogue" value="JioSaavn · managed by VELORA" />
      <Line label="Discovery fallback" value="YouTube Music · managed by VELORA" />
      <div style={{ padding: '2px 18px 10px', fontSize: 12, lineHeight: 1.4, color: 'var(--text3)' }}>No provider setup is required. JioSaavn supplies catalogue details; playback uses permitted exact-recording audio when available, otherwise YouTube’s visible player. Audiomack is currently disabled.</div>
    </Section>
    <Section title="Music">
      <Line label="Region for charts and search"><select value={s.region} onChange={(e) => setRegion(e.target.value)} style={{ background: 'var(--elevated)', color: 'var(--text)', border: '1px solid var(--hairline)', borderRadius: 8, padding: 6, fontSize: 14 }}>
        {regionOptions.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></Line>
      <Line label="YouTube search" value={!q.configured ? 'Not switched on' : q.exhausted ? 'Limit reached today' : q.searchUsed !== undefined ? `${q.searchUsed} / ${q.searchLimit} today` : q.source === 'dev' ? 'Local test source' : 'Ready'} />
      <Line label="Clear search cache" onClick={() => { clearSearchCache(); toast('Search cache cleared') }} />
    </Section>
    <Section title="Your data (kept on this device)">
      <Line label="Export backup" onClick={download} />
      <Line label="Import backup" onClick={() => file.current?.click()} />
      <input ref={file} type="file" accept="application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const r = importData(await f.text()); toast(r.message) ; e.target.value = '' }} />
      <Line label="Clear history and statistics" onClick={() => { if (confirm('Clear listening history and statistics?')) { clearHistory(); toast('History cleared') } }} />
      <Line label="Storage used" value={`${(usage / 1024).toFixed(1)} KB`} />
    </Section>
    <Section title="About">
      <Line label="VELORA Web" value="Preview" />
      <Line label="Playback" value="VELORA audio engine · exact-recording sources" />
      <Line label="Not available on web" value="Jam, downloads, background YouTube" />
    </Section>
    <div style={{ ...sub, padding: '14px 30px 0', lineHeight: 1.5 }}>YouTube songs play in YouTube’s official player, which must stay visible and stops when the screen locks. Audius songs play in VELORA’s own player and keep going with the screen off.</div>
  </>
}

// ---------------------------------------------------------------- Track menu and overlays

export function TrackMenu({ id }: { id: string }) {
  const t = trackById(id)
  const playlists = useStore((d) => d.playlists)
  const fav = usePlayer((s) => s.liked.includes(id))
  const { go } = usePhone()
  const [adding, setAdding] = useState(false)
  const close = () => setNav({ menu: null })
  const act = (icon: string, label: string, f: () => void) => <button className="act pbtn" onClick={() => { f(); close() }}><Icon name={icon} size={20} />{label}</button>
  return <div className="play-menu" onClick={close}><div onClick={(e) => e.stopPropagation()}>
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '4px 16px 10px' }}><Art src={cover(id)} size={48} radius={8} /><div style={{ minWidth: 0 }}><div className="ell" style={ttl}>{t.title}</div><div className="ell" style={sub}>{t.artist}</div></div></div>
    {!adding ? <>
      {act('play', 'Play next', () => enqueue(id, true))}
      {act('queue', 'Add to queue', () => enqueue(id))}
      {act('heart', fav ? 'Remove from Liked Songs' : 'Add to Liked Songs', () => toggleLike(id))}
      <button className="act pbtn" onClick={() => setAdding(true)}><Icon name="library" size={20} />Add to playlist</button>
      {act('person', 'Search this artist', () => { setNav({ seed: t.artist.split(',')[0].trim(), detail: null }); go('search') })}
    </> : <>
      <button className="act pbtn" onClick={() => { const n = prompt('Playlist name'); if (n) { const p = createPlaylist(n, [id]); toast(`Added to ${p.name}`); close() } }}><Icon name="plus" size={20} />New playlist…</button>
      {playlists.map((p) => <button key={p.id} className="act pbtn" onClick={() => { addToPlaylist(p.id, id); toast(`Added to ${p.name}`); close() }}><Icon name="library" size={20} />{p.name}</button>)}
    </>}
  </div></div>
}

export function AppearanceOverlay() {
  return <div className="play-overlay"><div className="close"><button className="play-pill on" onClick={() => setNav({ overlay: null })}>Done</button></div>
    <div style={{ padding: '0 10px 40px' }}><AppearancePanel hide={['Packs']} /></div></div>
}
export function StudioOverlay() {
  return <div className="play-overlay"><div className="close"><button className="play-pill on" onClick={() => setNav({ overlay: null })}>Done</button></div>
    <Suspense fallback={<SkelRows n={6} />}><Studio /></Suspense></div>
}
void upsert; void ARTISTS; void lyricsState; void portrait; void itemArt; void useTap; void update; void store; void removeFromPlaylist
