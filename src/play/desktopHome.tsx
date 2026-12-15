// VELORA Web's default Home on a laptop or desktop screen: tabs, two columns of recommended songs, album and artist carousels and a Jump Back In row.
// (Always used on desktop, whichever Home layout is chosen; phone and tablet use the chosen layout.)
import { useRef, useState } from 'react'
import { Icon } from '../phone/Icon'
import { Art } from '../phone/parts'
import { itemArt } from './artwork'
import { S } from '../phone/home'
import { trackById, type Item } from './content'
import { playList, playTrack, toggleLike, usePlayer } from './player'
import { setNav } from './ui'
import { SkelCards, SkelRows } from './skeleton'

const TABS = ['Home', 'Hot & New', "Editor's Picks"] as const
const SOURCES: Record<(typeof TABS)[number], { songs: string[]; albums: string[] }> = {
  Home: { songs: ['picks', 'madeForYou', 'albums'], albums: ['daily', 'madeForYou'] },
  'Hot & New': { songs: ['picks', 'discovery'], albums: ['picks', 'discovery'] },
  "Editor's Picks": { songs: ['madeForYou', 'albums', 'daily'], albums: ['madeForYou', 'albums'] },
}
const real = (it: Item) => it.track !== 'ph'
const uniq = (items: Item[]) => { const seen = new Set<string>(); return items.filter((i) => real(i) && !seen.has(i.track) && seen.add(i.track)) }
const pool = (keys: string[]) => uniq(keys.flatMap((k) => S[k]?.items ?? []))
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

function Head({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="dh-head"><h2>{title}</h2><div className="dh-tools">{children}</div></div>
}
const Round = ({ icon, label, onClick, size = 18 }: { icon: string; label: string; onClick: () => void; size?: number }) =>
  <button className="pbtn dh-round" aria-label={label} title={label} onClick={onClick}><Icon name={icon} size={size} /></button>

function SongRow({ it, queue, index }: { it: Item; queue: string[]; index: number }) {
  const t = trackById(it.track), liked = usePlayer((p) => p.liked.includes(it.track)), cur = usePlayer((p) => p.queue[p.index] === it.track)
  return <div className={`dh-song${cur ? ' on' : ''}`} onDoubleClick={() => playList(queue, index)}>
    <button className="pbtn dh-song-main" onClick={() => playList(queue, index)} aria-label={`Play ${t.title}`}>
      <span className="dh-cover"><Art src={itemArt(it)} size={56} radius={6} /><span className="dh-playicon"><Icon name="play" size={18} /></span></span>
      <span className="dh-song-text"><span className="ell dh-song-title">{t.title}</span><span className="ell dh-song-sub">{t.artist}{t.year ? ` • ${t.year}` : ''}</span></span>
    </button>
    <span className="dh-dur">{t.duration > 1 ? mmss(t.duration) : ''}</span>
    <span className="dh-actions">
      <button className="pbtn dh-mini" aria-label={liked ? 'Remove from favourites' : 'Add to favourites'} onClick={() => toggleLike(it.track)} style={liked ? { color: 'var(--accent)', opacity: 1 } : undefined}><Icon name={liked ? 'heart' : 'heartLine'} size={19} /></button>
      <button className="pbtn dh-mini" aria-label="More" onClick={() => setNav({ menu: it.track })}><Icon name="more" size={19} /></button>
    </span>
  </div>
}

function Carousel({ items, round }: { items: Item[]; round?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  return { ref, el: <div ref={ref} className="hscroll dh-rail">{items.map((it, i) => round
    ? <button key={it.id + i} className="pbtn dh-artist" onClick={() => playTrack(it.track)}><Art src={itemArt({ ...it, kind: 'single' })} size={56} round /><span><span className="ell dh-song-title">{it.title}</span><span className="ell dh-song-sub">Artist</span></span></button>
    : <button key={it.id + i} className="pbtn dh-album" onClick={() => playTrack(it.track)}><Art src={itemArt(it)} size="100%" radius={8} /><span className="ell dh-song-title">{it.title}</span><span className="ell dh-song-sub">{it.subtitle}</span></button>)}</div> }
}

export function DesktopHome() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Home')
  const [turn, setTurn] = useState(0)
  const src = SOURCES[tab]
  const rotate = <T,>(a: T[]) => a.length ? [...a.slice(turn % a.length), ...a.slice(0, turn % a.length)] : a
  const songs = rotate(pool(src.songs)).slice(0, 12), queue = songs.map((s) => s.track)
  const albums = rotate(pool(src.albums)), artists = rotate(uniq(S.artists?.items ?? [])), back = uniq(S.recent?.items ?? [])
  const alb = Carousel({ items: albums }), art = Carousel({ items: artists, round: true })
  const slide = (r: React.RefObject<HTMLDivElement | null>, d: number) => r.current?.scrollBy({ left: d * Math.max(300, (r.current?.clientWidth ?? 600) * 0.8), behavior: 'smooth' })
  const waiting = songs.length === 0 && albums.length === 0
  return <div className="dh">
    <div className="dh-tabs" role="tablist">{TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} className="pbtn dh-tab" onClick={() => setTab(t)}>{t}</button>)}</div>
    <Head title="Recommended Songs"><Round icon="radio" label="Infinite radio" onClick={() => queue.length && playList(queue, 0)} /><Round icon="shuffle" label="Refresh" onClick={() => setTurn((n) => n + 6)} /></Head>
    {waiting ? <div className="dh-songs-sk"><SkelRows n={6} pad={6} /><SkelRows n={6} pad={6} /></div> : <div className="dh-songs">{songs.map((it, i) => <SongRow key={it.id + i} it={it} queue={queue} index={i} />)}</div>}
    {waiting && <><Head title="Recommended Albums" /><SkelCards n={6} size={190} /><Head title="Recommended Artists" /><SkelCards n={7} size={150} round /></>}
    {albums.length > 0 && <><Head title="Recommended Albums"><Round icon="shuffle" label="Refresh" onClick={() => setTurn((n) => n + 6)} /><Round icon="chevronLeft" label="Previous" onClick={() => slide(alb.ref, -1)} /><Round icon="chevronRight" label="Next" onClick={() => slide(alb.ref, 1)} /></Head>{alb.el}</>}
    {artists.length > 0 && <><Head title="Recommended Artists"><Round icon="chevronLeft" label="Previous" onClick={() => slide(art.ref, -1)} /><Round icon="chevronRight" label="Next" onClick={() => slide(art.ref, 1)} /></Head>{art.el}</>}
    {back.length > 0 && <><Head title="Jump Back In" />
      <div className="dh-rail dh-back">{back.slice(0, 8).map((it, i) => <button key={it.id + i} className="pbtn dh-album" onClick={() => playTrack(it.track)}><Art src={itemArt(it)} size="100%" radius={8} /><span className="ell dh-song-title">{it.title}</span><span className="ell dh-song-sub">{it.subtitle}</span></button>)}</div></>}
  </div>
}
