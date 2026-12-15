// VELORA Web on a wide screen: the same screens, themes and player as the phone layout, with a sidebar for navigation and the
// Now Playing screen as a panel on the right instead of a full-screen sheet. Below DESKTOP_MIN the phone layout is used unchanged.
import type React from 'react'
import { useEffect, useRef, useState } from 'react'
import { usePhone } from '../phone/context'
import { Icon, Eclipse } from '../phone/Icon'
import { play, pause, next, previous, usePlayer, usePosition, seek, setShuffle, cycleRepeat, setVolume, toggleLike } from './player'
import { trackById } from './content'
import { Art, useNowTrack } from '../phone/parts'
import { LyricsView, QueueList } from '../phone/player'
import { cover } from './artwork'
import { setAppearance } from '../engine/appearance'
import { BACKGROUNDS } from '../engine/definitions'
import { backgroundLayer } from '../engine/backgrounds'
import { setNav, useNav } from './ui'

export const DESKTOP_MIN = 960, TABLET_MIN = 700
export type Layout = 'phone' | 'tablet' | 'desktop'
const qD = `(min-width: ${DESKTOP_MIN}px)`, qT = `(min-width: ${TABLET_MIN}px)`
/** `?ui=phone|tablet|desktop` forces a layout (testing and screenshots); otherwise the window width decides. */
const forced = (): Layout | null => { try { const v = new URLSearchParams(location.search).get('ui'); return v === 'phone' || v === 'tablet' || v === 'desktop' ? v : null } catch { return null } }
const current = (): Layout => forced() ?? (matchMedia(qD).matches ? 'desktop' : matchMedia(qT).matches ? 'tablet' : 'phone')

/** phone: one column with a tab bar. tablet: icon rail + content, Now Playing slides over it. desktop: sidebar + content + Now Playing panel. */
export function useLayout(): Layout {
  const [l, setL] = useState<Layout>(current)
  useEffect(() => {
    const f = () => setL(current()), ms = [matchMedia(qD), matchMedia(qT)]
    ms.forEach((m) => m.addEventListener('change', f)); return () => ms.forEach((m) => m.removeEventListener('change', f))
  }, [])
  return l
}

const ITEMS: [string, string, string][] = [['home', 'home', 'Home'], ['library', 'library', 'Library'], ['recent', 'clock', 'Recent'], ['explore', 'explore', 'Explore'], ['radio', 'radio', 'Radio'], ['settings', 'gear', 'Settings']]

const SIDE_KEY = 'velora.play.sidebar'
/** The sidebar can fold to icons (the "<" at the top); the choice is remembered. */
function useSideCollapsed(off: boolean): [boolean, () => void] {
  const [c, setC] = useState(() => { try { return localStorage.getItem(SIDE_KEY) === 'collapsed' } catch { return false } })
  useEffect(() => { document.documentElement.style.setProperty('--side-w', off ? '76px' : c ? '76px' : '250px') }, [c, off])
  return [c, () => setC((v) => { const n = !v; try { localStorage.setItem(SIDE_KEY, n ? 'collapsed' : 'open') } catch { /* private mode */ } return n })]
}

/** Outline icons for the sidebar (the app's own glyphs for Home and Explore are solid). */
function SideIcon({ name, size = 22 }: { name: string; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, style: { display: 'block', flex: 'none' } }
  if (name === 'home') return <svg {...common}><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>
  if (name === 'explore') return <svg {...common}><circle cx="12" cy="12" r="9.5" /><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3z" /></svg>
  return <Icon name={name} size={size} />
}

export function Sidebar({ rail }: { rail?: boolean }) {
  const { screen, go } = usePhone()
  const nav = useNav()
  const [folded, toggle] = useSideCollapsed(!!rail)
  const slim = !!rail || folded
  const Item = ({ id, icon, label }: { id: string; icon: string; label: string }) => {
    const recent = id === 'recent'
    const on = recent ? nav.detail?.kind === 'history' : screen === id && !(nav.detail?.kind === 'history')
    return <button className="pbtn desk-item" aria-current={on ? 'page' : undefined} title={label}
      onClick={() => { if (recent) { go('library'); setNav({ detail: { kind: 'history', id: 'history' } }) } else go(id as never) }}
      style={{ color: on ? 'var(--accent)' : 'var(--text)', background: on ? 'var(--accent-soft)' : 'transparent', fontWeight: on ? 700 : 500 }}>
      <SideIcon name={icon} /><span>{label}</span>
    </button>
  }
  const Link = ({ icon, label, href }: { icon: string; label: string; href: string }) =>
    <a className="desk-link" href={href} target="_blank" rel="noopener noreferrer" title={label}><Icon name={icon} size={20} /><span>{label}</span></a>
  return <aside className={`desk-side${slim ? ' rail' : ''}`} aria-label="Navigation">
    <div className="desk-brand"><Eclipse size={28} /><span>VELORA</span>
      {!rail && <button className="pbtn desk-fold" aria-label={folded ? 'Expand sidebar' : 'Collapse sidebar'} title={folded ? 'Expand sidebar' : 'Collapse sidebar'} onClick={toggle}><Icon name={folded ? 'chevronRight' : 'chevronLeft'} size={16} /></button>}
    </div>
    <nav>{ITEMS.map(([id, icon, label]) => <Item key={id} id={id} icon={icon} label={label} />)}</nav>
    <div className="desk-grow" />
    <div className="desk-rule" />
    <button className="desk-link pbtn" title="Appearance" onClick={() => setNav({ overlay: 'appearance' })}><Icon name="palette" size={20} /><span>Appearance</span></button>
    <button className="desk-link pbtn" title="Profile" onClick={() => go('profile')}><Icon name="person" size={20} /><span>Profile</span></button>
    <Link icon="info" label="About" href="https://veloramusic.vercel.app/" />
    <Link icon="download" label="Get the App" href="https://veloramusic.vercel.app/#/download" />
    <Link icon="sparkles" label="GitHub" href="https://github.com/shaiksajidhussain/velora_web" />
  </aside>
}

/** A quick background switcher for the desktop top bar: every background as a small preview, and the strength slider. */
function BackgroundPicker() {
  const { a, r } = usePhone(), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null)
  const id = usePlayer((p) => p.queue[p.index])
  useEffect(() => {
    if (!open) return
    const on = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }, k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    addEventListener('mousedown', on); addEventListener('keydown', k); return () => { removeEventListener('mousedown', on); removeEventListener('keydown', k) }
  }, [open])
  return <div className="desk-bg" ref={box}>
    <button className="pbtn desk-profile" aria-label="Change background" aria-expanded={open} title="Background" onClick={() => setOpen((v) => !v)}><Icon name="palette" size={20} /></button>
    {open && <div className="desk-bg-pop" role="dialog" aria-label="Background">
      <div className="desk-bg-grid">{BACKGROUNDS.map((b) => {
        const l = backgroundLayer(b.id, r.accent, r.canvasFill, r.dark, a.bgIntensity, a.bgBrightness, id ?? 't1')
        return <button key={b.id} className="pbtn desk-bg-tile" aria-pressed={a.background === b.id} title={b.summary} onClick={() => setAppearance({ background: b.id })}>
          <span className="desk-bg-sw" style={{ background: l?.base ?? r.canvasFill }}>{l && l.image !== 'none' && <span style={{ position: 'absolute', inset: 0, backgroundImage: l.image, backgroundSize: 'cover', opacity: l.opacity }} />}</span>
          <span className="ell">{b.title}</span></button>
      })}</div>
      <label className="desk-bg-str"><span>Strength</span><input type="range" min={0} max={100} value={Math.round(a.bgIntensity * 100)} onChange={(e) => setAppearance({ bgIntensity: +e.target.value / 100 })} /></label>
    </div>}
  </div>
}

export function DesktopTopbar() {
  const { go, screen } = usePhone()
  return <header className="desk-topbar" aria-label="Desktop controls">
    <div className="desk-history" aria-label="Navigation history">
      <button className="pbtn" aria-label="Back" onClick={() => history.back()}><Icon name="chevronLeft" size={21} /></button>
      <button className="pbtn" aria-label="Forward" onClick={() => history.forward()}><Icon name="chevronRight" size={21} /></button>
    </div>
    {/* On the Search screen the page has its own search box, so this one would only repeat it. */}
    {screen === 'search' ? <span /> : <button className="pbtn desk-search" onClick={() => go('search')} aria-label="Search for tracks, artists and albums">
      <Icon name="search" size={23} /><span>Search for tracks, artists, albums…</span>
    </button>}
    <BackgroundPicker />
    <button className="pbtn desk-profile" aria-label="Open profile" onClick={() => go('profile')}><Icon name="person" size={20} /></button>
  </header>
}

/** Keyboard: Space plays/pauses, N/P skip, Esc closes the player panel. Ignored while typing. */
export function useDesktopKeys(playerOpen: boolean, close: () => void) {
  const playingRef = useRef(false); playingRef.current = usePlayer((s) => s.playing)
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (/^(input|textarea|select)$/i.test(t.tagName) || t.isContentEditable)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape' && playerOpen) close()
      else if (e.code === 'Space') { e.preventDefault(); (playingRef.current ? pause : play)() }
      else if (e.key === 'n' || e.key === 'N') next()
      else if (e.key === 'p' || e.key === 'P') previous()
    }
    addEventListener('keydown', on); return () => removeEventListener('keydown', on)
  }, [playerOpen, close])
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** The laptop/desktop player bar: the song at the left, transport and a scrubber in the middle, like / queue / lyrics / volume at the right. */
export function DesktopPlayerBar() {
  const { openPlayer } = usePhone()
  const id = usePlayer((p) => p.queue[p.index]), has = usePlayer((p) => p.queue.length > 0), playing = usePlayer((p) => p.playing)
  const shuffle = usePlayer((p) => p.shuffle), repeat = usePlayer((p) => p.repeat), volume = usePlayer((p) => p.volume), liked = usePlayer((p) => p.liked.includes(p.queue[p.index]))
  const pos = usePosition(), t = has ? trackById(id) : null, dur = t && t.duration > 1 ? t.duration : 0
  const frac = dur ? Math.min(1, pos / dur) : 0
  return <div className="dpbar" role="region" aria-label="Player">
    <div className="dp-left" onClick={() => has && openPlayer()}>
      {t ? <Art src={cover(t.id)} size={56} radius={6} /> : <span className="dp-blank" />}
      <div style={{ minWidth: 0 }}><div className="ell dp-title">{t?.title ?? 'Nothing playing'}</div><div className="ell dp-sub">{t ? `${t.album ? t.album + ' · ' : ''}${t.artist}` : 'VELORA'}</div></div>
    </div>
    <div className="dp-mid">
      <div className="dp-ctrl">
        <button className="pbtn dp-b" aria-label="Shuffle" onClick={() => setShuffle(!shuffle)} style={{ color: shuffle ? 'var(--accent)' : 'var(--text2)' }}><Icon name="shuffle" size={19} /></button>
        <button className="pbtn dp-b" aria-label="Previous" onClick={() => previous()}><Icon name="prev" size={22} /></button>
        <button className="pbtn dp-play" aria-label={playing ? 'Pause' : 'Play'} onClick={() => (playing ? pause() : play())}><Icon name={playing ? 'pause' : 'play'} size={22} /></button>
        <button className="pbtn dp-b" aria-label="Next" onClick={() => next()}><Icon name="next" size={22} /></button>
        <button className="pbtn dp-b" aria-label={`Repeat ${repeat}`} onClick={() => cycleRepeat()} style={{ color: repeat !== 'off' ? 'var(--accent)' : 'var(--text2)' }}><Icon name="repeat" size={19} /></button>
      </div>
      <div className="dp-scrub"><span>{mmss(pos)}</span>
        <input type="range" min={0} max={1000} value={Math.round(frac * 1000)} aria-label="Seek" disabled={!dur} onChange={(e) => seek((+e.target.value / 1000) * dur)} style={{ ['--p' as never]: `${frac * 100}%` }} />
        <span>{dur ? mmss(dur) : '0:00'}</span></div>
    </div>
    <div className="dp-right">
      <button className="pbtn dp-b" aria-label="Like" disabled={!has} onClick={() => id && toggleLike(id)} style={{ color: liked ? 'var(--accent)' : 'var(--text2)' }}><Icon name={liked ? 'heart' : 'heartLine'} size={20} /></button>
      <button className="pbtn dp-b" aria-label="Queue" onClick={() => openPlayer('queue')}><Icon name="queue" size={20} /></button>
      <button className="pbtn dp-b" aria-label="Lyrics" onClick={() => openPlayer('lyrics')}><Icon name="lyrics" size={20} /></button>
      <Icon name="volLow" size={18} />
      <input type="range" className="dp-vol" min={0} max={100} value={Math.round(volume * 100)} aria-label="Volume" onChange={(e) => setVolume(+e.target.value / 100)} style={{ ['--p' as never]: `${volume * 100}%` }} />
    </div>
  </div>
}

/** The desktop Now Playing panel: artwork and controls as separate rounded cards over a blurred copy of the cover. Lyrics and
 *  Queue open the shared Now Playing screen (which has its own back button). */
export function DesktopNowPlaying({ Fallback }: { Fallback: () => React.ReactElement }) {
  const { closePlayer, pane, setPane } = usePhone()
  const id = usePlayer((p) => p.queue[p.index]), playing = usePlayer((p) => p.playing)
  const shuffle = usePlayer((p) => p.shuffle), repeat = usePlayer((p) => p.repeat), volume = usePlayer((p) => p.volume)
  const liked = usePlayer((p) => p.liked.includes(p.queue[p.index]))
  const pos = usePosition(), t = id ? trackById(id) : null, dur = t && t.duration > 1 ? t.duration : 0
  const frac = dur ? Math.min(1, pos / dur) : 0
  const [full, setFull] = useState(false)
  const [side, setSide] = useState<null | 'lyrics' | 'queue'>(null)
  const nowTr = useNowTrack()
  const nextId = usePlayer((p) => p.queue[p.index + 1]), upNext = nextId ? trackById(nextId) : null
  if (pane !== 'player' || !t) return <Fallback />
  const src = cover(t.id)
  if (full) return <div className="dfs">
    <div className="dfs-bg" key={src} style={{ backgroundImage: `url("${src}")` }} />
    <div className="dfs-top">
      <button className="pbtn dfs-ic" aria-label="Exit full screen" onClick={() => setFull(false)}><Icon name="chevronDown" size={22} /></button>
      <button className={`pbtn dfs-ic${side === 'lyrics' ? ' on' : ''}`} aria-label="Lyrics" onClick={() => setSide(side === 'lyrics' ? null : 'lyrics')}><Icon name="lyrics" size={20} /></button>
      <span style={{ flex: 1 }} />
      <button className="pbtn dfs-ic" aria-label="More" onClick={() => setNav({ menu: t.id })}><Icon name="more" size={20} /></button>
    </div>
    <div className={`dfs-body${side ? ' lyr' : ''}`}>
      <div className="dfs-main">
      <div className={`dfs-disc${playing ? ' spin' : ''}`}><img key={src} src={src} alt="" draggable={false} /><span className="dfs-hole" /></div>
      <div className="dfs-title ell" key={t.id}>{t.title}</div>
      {t.album && <div className="dfs-album ell">{t.album}</div>}
      <div className="dfs-artist ell">{t.artist}</div>
      <div className="dp-scrub dfs-scrub"><span>{mmss(pos)}</span>
        <input type="range" min={0} max={1000} value={Math.round(frac * 1000)} aria-label="Seek" disabled={!dur} onChange={(e) => seek((+e.target.value / 1000) * dur)} style={{ ['--p' as never]: `${frac * 100}%` }} />
        <span>{dur ? mmss(dur) : '0:00'}</span></div>
      <div className="dfs-ctl">
        <button className="pbtn dp-b" aria-label="Like" onClick={() => toggleLike(t.id)} style={{ color: liked ? 'var(--accent)' : '#fff' }}><Icon name={liked ? 'heart' : 'heartLine'} size={22} /></button>
        <span style={{ flex: 1 }} />
        <button className="pbtn dp-b" aria-label="Shuffle" onClick={() => setShuffle(!shuffle)} style={{ color: shuffle ? 'var(--accent)' : '#fff' }}><Icon name="shuffle" size={20} /></button>
        <button className="pbtn dp-b" aria-label="Previous" onClick={() => previous()}><Icon name="prev" size={26} /></button>
        <button className="pbtn dp-play" aria-label={playing ? 'Pause' : 'Play'} onClick={() => (playing ? pause() : play())}><Icon name={playing ? 'pause' : 'play'} size={26} /></button>
        <button className="pbtn dp-b" aria-label="Next" onClick={() => next()}><Icon name="next" size={26} /></button>
        <button className="pbtn dp-b" aria-label={`Repeat ${repeat}`} onClick={() => cycleRepeat()} style={{ color: repeat !== 'off' ? 'var(--accent)' : '#fff' }}><Icon name="repeat" size={20} /></button>
        <span style={{ flex: 1 }} />
        <button className="pbtn dp-b" aria-label="Queue" onClick={() => setSide(side === 'queue' ? null : 'queue')} style={{ color: side === 'queue' ? 'var(--accent)' : '#fff' }}><Icon name="queue" size={22} /></button>
      </div>
      <div className="dfs-vol"><Icon name="volLow" size={18} /><input type="range" className="dp-vol" min={0} max={100} value={Math.round(volume * 100)} aria-label="Volume" onChange={(e) => setVolume(+e.target.value / 100)} style={{ ['--p' as never]: `${volume * 100}%` }} /></div>
      {upNext && <button className="pbtn dfs-next" onClick={() => next()}><Art src={cover(upNext.id)} size={36} radius={5} /><div style={{ minWidth: 0, textAlign: 'left' }}><div className="dfs-nl">UP NEXT</div><div className="ell">{upNext.title} · {upNext.artist}</div></div></button>}
      </div>
      {side && <div className="dfs-side" key={side}>{side === 'lyrics' ? <LyricsView tr={nowTr} big /> : <div className="dfs-q"><QueueList /></div>}</div>}
    </div>
  </div>
  return <div className="dnp">
    <div className="dnp-bg" style={{ backgroundImage: `url("${src}")` }} />
    <div className="dnp-top">
      <button className="pbtn dnp-ic" aria-label="Minimise" onClick={() => (full ? setFull(false) : closePlayer())}><Icon name="chevronDown" size={20} /></button>
      <div className="dnp-from"><span>Now playing</span><b className="ell">{t.album || t.artist}</b></div>
      <button className="pbtn dnp-ic" aria-label={full ? 'Exit full screen' : 'Full screen'} onClick={() => setFull(!full)}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}</svg></button>
      <button className="pbtn dnp-ic" aria-label="More" onClick={() => setNav({ menu: t.id })}><Icon name="more" size={20} /></button>
    </div>
    <div className="dnp-card dnp-art" onClick={() => setFull(!full)} style={{ cursor: 'pointer' }}><Art src={src} size={300} radius={18} /></div>
    <div className="dnp-card dnp-info">
      <div style={{ minWidth: 0, flex: 1 }}><div className="ell dnp-title">{t.title}</div><div className="ell dnp-artist">{t.artist}</div></div>
      <button className="pbtn dnp-ic" aria-label="Like" onClick={() => toggleLike(t.id)} style={{ color: liked ? 'var(--accent)' : 'var(--text2)' }}><Icon name={liked ? 'heart' : 'heartLine'} size={22} /></button>
    </div>
    <div className="dnp-card dnp-ctl">
      <div className="dp-scrub"><span>{mmss(pos)}</span>
        <input type="range" min={0} max={1000} value={Math.round(frac * 1000)} aria-label="Seek" disabled={!dur} onChange={(e) => seek((+e.target.value / 1000) * dur)} style={{ ['--p' as never]: `${frac * 100}%` }} />
        <span>{dur ? mmss(dur) : '0:00'}</span></div>
      <div className="dp-ctrl">
        <button className="pbtn dp-b" aria-label="Shuffle" onClick={() => setShuffle(!shuffle)} style={{ color: shuffle ? 'var(--accent)' : 'var(--text2)' }}><Icon name="shuffle" size={19} /></button>
        <button className="pbtn dp-b" aria-label="Previous" onClick={() => previous()}><Icon name="prev" size={24} /></button>
        <button className="pbtn dp-play" aria-label={playing ? 'Pause' : 'Play'} onClick={() => (playing ? pause() : play())}><Icon name={playing ? 'pause' : 'play'} size={24} /></button>
        <button className="pbtn dp-b" aria-label="Next" onClick={() => next()}><Icon name="next" size={24} /></button>
        <button className="pbtn dp-b" aria-label={`Repeat ${repeat}`} onClick={() => cycleRepeat()} style={{ color: repeat !== 'off' ? 'var(--accent)' : 'var(--text2)' }}><Icon name="repeat" size={19} /></button>
      </div>
    </div>
    <div className="dnp-row">
      <div className="dnp-card dnp-vol"><Icon name="volLow" size={16} /><input type="range" className="dp-vol" min={0} max={100} value={Math.round(volume * 100)} aria-label="Volume" onChange={(e) => setVolume(+e.target.value / 100)} style={{ ['--p' as never]: `${volume * 100}%` }} /></div>
      <button className="pbtn dnp-card dnp-sq" aria-label="Lyrics" onClick={() => setPane('lyrics')}><Icon name="lyrics" size={20} /></button>
      <button className="pbtn dnp-card dnp-sq" aria-label="Queue" onClick={() => setPane('queue')}><Icon name="queue" size={20} /></button>
    </div>
  </div>
}
