// The thirteen Now Playing layouts (PlayerStyles.swift), with lyrics, the queue and the player's
// appearance menu. All draw the same player state, controls and gestures.
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { usePhone } from './context'
import { Art, Controls, tabOptions, Explicit, LikeButton, ProgressBar, StatusBar, WithPosition, useNowTrack } from './parts'
import { Icon } from './Icon'
import { cover } from '../demo/artwork'
import { fmt, lyricsFor, trackById, type Track } from '../demo/content'
import { moveInQueue, next, playAt, position, previous, seek, setVolume, toggle, usePlayer } from '../engine/player'
import {
  type PlayerStyle, ARTWORK_SHAPES, CONTROL_STYLES, PLAYER_STYLES, PROGRESS_STYLES, artworkIncompatibility,
} from '../engine/definitions'
import { setAppearance } from '../engine/appearance'

// MARK: Shared pieces

function TopBar({ label = 'Playing from Album', light = true }: { label?: string; light?: boolean }) {
  const { closePlayer, setMenu, still } = usePhone()
  const tr = useNowTrack()
  const ink = light ? '#fff' : 'var(--text)'
  return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 16px 0', color: ink }}>
    <button className="pbtn" aria-label="Close player" onClick={still ? undefined : closePlayer} style={{ width: 40, height: 40, color: ink }}><Icon name="chevronDown" size={24} /></button>
    <div style={{ textAlign: 'center', minWidth: 0 }}>
      <div style={{ fontSize: 10.5, letterSpacing: 1.2, textTransform: 'uppercase', opacity: 0.6, fontWeight: 600 }}>{label}</div>
      <div className="ell" style={{ fontSize: 13, fontWeight: 600 }}>{tr.album}</div>
    </div>
    <button className="pbtn" aria-label="Player appearance" onClick={still ? undefined : () => setMenu(true)} style={{ width: 40, height: 40, color: ink }}><Icon name="more" size={22} /></button>
  </div>
}

function Titles({ tr, ink = '#fff', size = 22, center, like = true }: { tr: Track; ink?: string; size?: number; center?: boolean; like?: boolean }) {
  return <div data-np-titles style={{ display: 'flex', alignItems: 'center', gap: 10, color: ink, justifyContent: center ? 'center' : undefined, textAlign: center ? 'center' : undefined }}>
    <div style={{ flex: center ? undefined : 1, minWidth: 0 }}>
      <div className="ell" style={{ fontSize: size, fontWeight: 700, letterSpacing: -0.3 }}>{tr.title}{tr.explicit && <Explicit />}</div>
      <div className="ell" style={{ fontSize: size * 0.72, opacity: 0.65, marginTop: 1 }}>{tr.artist}</div>
    </div>
    {like && !center && <LikeButton id={tr.id} color={ink} />}
  </div>
}

function Volume({ ink = '#fff' }: { ink?: string }) {
  const { still } = usePhone()
  const v = usePlayer((s) => s.volume)
  return <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: ink }}>
    <Icon name="volLow" size={17} color={ink} style={{ opacity: 0.6 }} />
    <input type="range" min={0} max={1} step={0.01} value={v} aria-label="Volume" disabled={still} onChange={(e) => setVolume(+e.target.value)}
      className="vol" style={{ flex: 1, '--v': `${v * 100}%`, color: ink } as CSSProperties} />
    <Icon name="volHigh" size={17} color={ink} style={{ opacity: 0.6 }} />
  </div>
}

function Footer({ ink = '#fff' }: { ink?: string }) {
  const { pane, setPane, still } = usePhone()
  const b = (icon: string, label: string, on: boolean, act: () => void) =>
    <button className="pbtn" aria-label={label} aria-pressed={on} onClick={still ? undefined : act}
      style={{ width: 44, height: 36, borderRadius: 10, color: on ? 'var(--accent)' : ink, background: on ? 'rgba(255,255,255,.12)' : 'transparent' }}><Icon name={icon} size={21} /></button>
  return <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', color: ink, opacity: 0.9 }}>
    {b('lyrics', 'Lyrics', pane === 'lyrics', () => setPane(pane === 'lyrics' ? 'player' : 'lyrics'))}
    {tabOptions.output && b('airplay', 'Output', false, () => {})}
    {b('queue', 'Queue', pane === 'queue', () => setPane(pane === 'queue' ? 'player' : 'queue'))}
  </div>
}

/** The cover after the person's artwork presentation, where the layout allows it. */
function Cover({ tr, size, style, dflt = 14 }: { tr: Track; size: number | string; style?: CSSProperties; dflt?: number }) {
  const { a } = usePhone()
  const shape = artworkIncompatibility(a.artwork, a.player) ? 'automatic' : a.artwork
  const radius = shape === 'square' ? 0 : shape === 'rounded' ? 22 : shape === 'circular' ? 9999 : shape === 'framed' ? 2 : dflt
  const img = <Art src={cover(tr.id)} size={shape === 'fullBleed' ? '100%' : size} radius={radius}
    style={{ boxShadow: shape === 'framed' ? 'none' : '0 24px 50px rgba(0,0,0,.45)', transition: 'border-radius .3s', ...style }} />
  if (shape === 'framed') return <div style={{ padding: 12, background: '#f6f3ec', boxShadow: '0 24px 50px rgba(0,0,0,.45)', width: 'fit-content', margin: '0 auto' }}>{img}</div>
  return img
}

const darkBase = (tr: Track) => `linear-gradient(180deg, color-mix(in srgb, ${tr.palette.bg} 80%, #000) 0%, color-mix(in srgb, ${tr.palette.bg} 45%, #000) 100%)`
const Stack = ({ children, gap = 18, style }: { children: ReactNode; gap?: number; style?: CSSProperties }) =>
  <div style={{ display: 'flex', flexDirection: 'column', gap, ...style }}>{children}</div>

/** Hi-Fi Studio's row of hardware keys: back 15 s, previous, play, next, forward 15 s. */
function HiFiKeys({ still }: { still: boolean }) {
  const playing = usePlayer((s) => s.playing) && !still
  const key = (label: ReactNode, act: () => void, name: string, hot?: boolean) =>
    <button className="pbtn" aria-label={name} onClick={still ? undefined : act} style={{ height: 50, borderRadius: 8, color: hot ? '#111' : '#e9eaee',
      background: hot ? 'var(--accent)' : 'linear-gradient(#2a2c31, #1d1f23)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.12), 0 3px 0 #08090a', display: 'grid', placeItems: 'center',
      fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12, fontWeight: 700 }}>{label}</button>
  return <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.4fr 1fr 1fr', gap: 8 }}>
    {key('−15', () => seek(position() - 15), 'Back 15 seconds')}
    {key(<Icon name="prev" size={20} />, previous, 'Previous')}
    {key(<Icon name={playing ? 'pause' : 'play'} size={22} />, toggle, playing ? 'Pause' : 'Play', true)}
    {key(<Icon name="next" size={20} />, next, 'Next')}
    {key('+15', () => seek(position() + 15), 'Forward 15 seconds')}
  </div>
}

function CurrentLyric({ style }: { style?: CSSProperties }) {
  return <WithPosition>{(pos, tr) => {
    const lines = lyricsFor(tr)
    const cur = [...lines].reverse().find((l) => l.time <= pos) ?? lines[0]
    return <div style={{ textAlign: 'center', fontSize: 17, fontWeight: 600, ...style }}>{cur?.text ?? ""}</div>
  }}</WithPosition>
}

// MARK: The layouts

function Cinematic({ tr }: { tr: Track }) {
  return <div style={{ height: '100%', position: 'relative', background: darkBase(tr), color: '#fff' }}>
    <div style={{ position: 'absolute', inset: '0 0 auto 0', height: 520, overflow: 'hidden' }}>
      <img src={cover(tr.id)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', WebkitMaskImage: 'linear-gradient(#000 45%, transparent)', maskImage: 'linear-gradient(#000 45%, transparent)' }} />
    </div>
    <div style={{ position: 'absolute', left: -60, right: -60, top: 300, height: 420, background: `radial-gradient(50% 50% at 50% 50%, color-mix(in srgb, ${tr.palette.accent} 30%, transparent), transparent)` }} />
    <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <StatusBar light /><TopBar />
      <Stack style={{ marginTop: 'auto', padding: '0 26px 34px' }}>
        <Titles tr={tr} size={26} /><ProgressBar color={tr.palette.accent} /><Controls color="#fff" playInk={tr.palette.bg} playFill="#fff" /><Volume /><Footer />
      </Stack>
    </div>
  </div>
}

function Classic({ tr }: { tr: Track }) {
  return <div style={{ height: '100%', background: darkBase(tr), display: 'flex', flexDirection: 'column', color: '#fff' }}>
    <StatusBar light /><TopBar />
    <div style={{ display: 'grid', placeItems: 'center', padding: '26px 0 0' }}><Cover tr={tr} size={318} /></div>
    <Stack style={{ padding: '30px 28px 34px', marginTop: 'auto' }}>
      <Titles tr={tr} /><ProgressBar color="#fff" /><Controls color="#fff" playFill="#fff" playInk={tr.palette.bg} /><Volume /><Footer />
    </Stack>
  </div>
}

function Vinyl({ tr }: { tr: Track }) {
  const { still } = usePhone()
  const playing = usePlayer((s) => s.playing) && !still
  return <div style={{ height: '100%', background: `radial-gradient(120% 70% at 50% 30%, color-mix(in srgb, ${tr.palette.bg} 70%, #222), #0b0b0d)`, display: 'flex', flexDirection: 'column', color: '#fff' }}>
    <StatusBar light /><TopBar label="Vinyl Studio" />
    <div style={{ position: 'relative', height: 360, display: 'grid', placeItems: 'center', marginTop: 10 }}>
      <div className={'record' + (playing ? ' spin' : '')} style={{ width: 320, height: 320, borderRadius: '50%', display: 'grid', placeItems: 'center',
        background: 'repeating-radial-gradient(circle, #161616 0 1.5px, #0c0c0c 1.5px 3px)', boxShadow: '0 30px 60px rgba(0,0,0,.6), inset 0 0 0 2px rgba(255,255,255,.08)' }}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'conic-gradient(from 30deg, transparent 0 20%, rgba(255,255,255,.08) 25%, transparent 30% 70%, rgba(255,255,255,.06) 75%, transparent 80%)' }} />
        <img src={cover(tr.id)} alt="" style={{ width: 132, height: 132, borderRadius: '50%', objectFit: 'cover', boxShadow: '0 0 0 3px #0c0c0c' }} />
        <div style={{ position: 'absolute', width: 10, height: 10, borderRadius: 9, background: '#d9d9d9' }} />
      </div>
      <svg width="120" height="260" viewBox="0 0 120 260" style={{ position: 'absolute', right: 16, top: -6, transform: `rotate(${playing ? 22 : 8}deg)`, transformOrigin: '86px 30px', transition: 'transform .8s' }} aria-hidden>
        <circle cx="86" cy="30" r="22" fill="#3a3a3e" stroke="#777" strokeWidth="2" /><circle cx="86" cy="30" r="8" fill="#bbb" />
        <path d="M86 30 L80 210 L58 240" stroke="#cfcfd4" strokeWidth="6" fill="none" strokeLinecap="round" />
        <rect x="44" y="232" width="28" height="18" rx="3" fill="#2a2a2e" stroke="#999" transform="rotate(-35 58 240)" />
      </svg>
    </div>
    <Stack style={{ padding: '10px 28px 34px', marginTop: 'auto' }}>
      <Titles tr={tr} /><ProgressBar color={tr.palette.accent} /><Controls color="#fff" playFill="#fff" playInk="#111" /><Footer />
    </Stack>
  </div>
}

function GlassDock({ tr }: { tr: Track }) {
  return <div style={{ height: '100%', position: 'relative', color: '#fff' }}>
    <img src={cover(tr.id)} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(rgba(0,0,0,.35), transparent 25%, transparent 50%, rgba(0,0,0,.35))' }} />
    <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <StatusBar light /><TopBar />
      <div style={{ marginTop: 'auto', margin: 'auto 14px 26px', padding: '18px 18px 14px', borderRadius: 30, background: 'rgba(30,30,34,.42)', backdropFilter: 'blur(28px) saturate(1.8)',
        border: '1px solid rgba(255,255,255,.22)', boxShadow: '0 20px 50px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.25)' }}>
        <Stack gap={14}><Titles tr={tr} size={20} /><ProgressBar color="#fff" compact /><Controls color="#fff" size={0.86} playFill="#fff" playInk="#111" /><Footer /></Stack>
      </div>
    </div>
  </div>
}

function EssentialOLED({ tr }: { tr: Track }) {
  return <div style={{ height: '100%', background: '#000', color: '#fff', display: 'flex', flexDirection: 'column' }}>
    <StatusBar light /><TopBar />
    <div style={{ display: 'grid', placeItems: 'center', marginTop: 40 }}><Cover tr={tr} size={270} dflt={8} style={{ boxShadow: 'none' }} /></div>
    <Stack style={{ padding: '0 30px 40px', marginTop: 'auto' }} gap={22}>
      <Titles tr={tr} size={21} /><ProgressBar color="#fff" /><Controls color="#fff" playFill="#fff" playInk="#000" /><Footer />
    </Stack>
  </div>
}

function FullBleed({ tr }: { tr: Track }) {
  return <div style={{ height: '100%', position: 'relative', color: '#fff' }}>
    <img src={cover(tr.id)} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
    <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(transparent 30%, color-mix(in srgb, ${tr.palette.bg} 92%, transparent) 72%)` }} />
    <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <StatusBar light /><TopBar />
      <Stack style={{ marginTop: 'auto', padding: '0 24px 34px' }}>
        <Titles tr={tr} size={28} /><ProgressBar color={tr.palette.accent} /><Controls color="#fff" playFill={tr.palette.accent} playInk={tr.palette.bg} /><Volume /><Footer />
      </Stack>
    </div>
  </div>
}

function TypographyOLED({ tr }: { tr: Track }) {
  return <div style={{ height: '100%', background: '#000', color: '#fff', display: 'flex', flexDirection: 'column' }}>
    <StatusBar light /><TopBar />
    <div style={{ padding: '40px 26px 0' }}>
      <div style={{ fontSize: 12, letterSpacing: 2, opacity: 0.5, fontWeight: 600 }}>NOW PLAYING</div>
      <div style={{ fontSize: 62, lineHeight: 0.95, fontWeight: 800, letterSpacing: -2.5, marginTop: 12, wordBreak: 'break-word' }}>{tr.title}</div>
      <div style={{ fontSize: 22, opacity: 0.6, marginTop: 14 }}>{tr.artist}</div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 22 }}>
        <Cover tr={tr} size={52} dflt={4} style={{ boxShadow: 'none' }} /><div style={{ fontSize: 12, opacity: 0.5 }}>From {tr.album}<br />{tr.year}</div>
      </div>
    </div>
    <Stack style={{ padding: '0 26px 40px', marginTop: 'auto' }} gap={20}><ProgressBar color="#fff" /><Controls color="#fff" playFill="#fff" playInk="#000" /><Footer /></Stack>
  </div>
}

function HiFi({ tr }: { tr: Track }) {
  const { still } = usePhone()
  const mono = 'ui-monospace, "SF Mono", Menlo, monospace'
  return <div style={{ height: '100%', background: 'linear-gradient(#1b1c1f, #0e0f11)', color: '#e9eaee', display: 'flex', flexDirection: 'column' }}>
    <StatusBar light /><TopBar label="Hi-Fi Studio" />
    <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginTop: 10 }}>
      {['SYNTH', '48 kHz', '24-bit', 'SIMULATED'].map((b) => <span key={b} style={{ fontFamily: mono, fontSize: 10, padding: '3px 7px', borderRadius: 4, border: '1px solid rgba(255,255,255,.25)', color: b === 'SIMULATED' ? 'var(--accent)' : undefined }}>{b}</span>)}
    </div>
    <div style={{ display: 'grid', placeItems: 'center', marginTop: 18 }}><Cover tr={tr} size={220} dflt={4} /></div>
    <WithPosition>{(pos, t) => <div style={{ display: 'flex', justifyContent: 'space-between', padding: '20px 26px 0', fontFamily: mono }}>
      <div><div style={{ fontSize: 10, opacity: 0.5 }}>ELAPSED</div><div style={{ fontSize: 40, fontWeight: 300 }}>{fmt(pos)}</div></div>
      <div style={{ textAlign: 'right' }}><div style={{ fontSize: 10, opacity: 0.5 }}>REMAINING</div><div style={{ fontSize: 40, fontWeight: 300, opacity: 0.6 }}>-{fmt(t.duration - pos)}</div></div>
    </div>}</WithPosition>
    <Stack style={{ padding: '6px 26px 34px', marginTop: 'auto' }} gap={16}>
      <Titles tr={tr} size={18} /><ProgressBar color="var(--accent)" options={{ timeLabels: 'hidden' }} />
      <HiFiKeys still={still} /><Footer ink="#e9eaee" />
    </Stack>
  </div>
}

function LyricsView({ tr, big, ink = '#fff' }: { tr: Track; big?: boolean; ink?: string }) {
  return <WithPosition>{(pos) => <LyricLines tr={tr} pos={pos} big={big} ink={ink} />}</WithPosition>
}

/** Synced lines. The current one is kept a little below the top as the song plays; the list scrolls freely by hand, and following resumes a few seconds after you stop. */
function LyricLines({ tr, pos, big, ink }: { tr: Track; pos: number; big?: boolean; ink: string }) {
  const { still } = usePhone()
  const lines = lyricsFor(tr)
  let cur = 0
  lines.forEach((l, i) => { if (l.time <= pos) cur = i })
  const box = useRef<HTMLDivElement>(null)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const handUntil = useRef(0)
  const hand = () => { handUntil.current = Date.now() + 3500 }
  useLayoutEffect(() => {
    const el = box.current, ln = refs.current[cur]; if (!el || !ln || Date.now() < handUntil.current) return
    el.scrollTo({ top: Math.max(0, ln.offsetTop - 110), behavior: still ? 'auto' : 'smooth' })
  }, [cur, tr.id, big, still, lines.length])
  if (!lines.length) return <div style={{ padding: '60px 30px', textAlign: 'center', color: ink, opacity: 0.6, fontSize: 15 }}>No time-synced lyrics for this song.</div>
  return <div ref={box} data-no-swipe className="lyric-scroll" onWheel={hand} onTouchStart={hand} onTouchMove={hand} onPointerDown={hand}
    style={{ height: '100%', overflowY: 'auto', position: 'relative', overscrollBehavior: 'contain', touchAction: 'pan-y', scrollbarWidth: 'none', WebkitMaskImage: 'linear-gradient(transparent, #000 12%, #000 80%, transparent)', maskImage: 'linear-gradient(transparent, #000 12%, #000 80%, transparent)' }}>
    <div style={{ padding: '110px 26px 260px' }}>
      {lines.map((l, i) => <button key={i} ref={(el) => { refs.current[i] = el }} className="pbtn" onClick={still ? undefined : () => { handUntil.current = 0; seek(l.time + 0.05) }}
        style={{ display: 'block', textAlign: 'left', padding: '7px 0', fontSize: big ? 28 : 23, fontWeight: 800, letterSpacing: -0.4, lineHeight: 1.15, color: ink, width: '100%', placeItems: 'initial',
          opacity: i === cur ? 1 : 0.32, transition: 'opacity .4s' }}>{l.text}</button>)}
    </div>
  </div>
}

function LyricsFirst({ tr }: { tr: Track }) {
  return <div style={{ height: '100%', background: darkBase(tr), color: '#fff', display: 'flex', flexDirection: 'column' }}>
    <StatusBar light /><TopBar label="Lyrics" />
    <div style={{ flex: 1, minHeight: 0, marginTop: 10 }}><LyricsView tr={tr} big /></div>
    <Stack style={{ padding: '10px 22px 30px' }} gap={12}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><Cover tr={tr} size={50} dflt={8} style={{ boxShadow: 'none' }} /><div style={{ flex: 1, minWidth: 0 }}><Titles tr={tr} size={16} /></div></div>
      <ProgressBar color="#fff" compact /><Controls color="#fff" size={0.8} playFill="#fff" playInk={tr.palette.bg} />
    </Stack>
  </div>
}

function QueueList({ ink = '#fff', compact }: { ink?: string; compact?: boolean }) {
  const { still } = usePhone()
  const queue = usePlayer((s) => s.queue)
  const index = usePlayer((s) => s.index)
  const up = queue.slice(index + 1).concat(queue.slice(0, index))
  return <div style={{ color: ink }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '0 4px 8px' }}>
      <div style={{ fontSize: 17, fontWeight: 700 }}>Up Next</div><div style={{ fontSize: 12, opacity: 0.55 }}>{up.length} songs · Autoplay on</div>
    </div>
    {up.slice(0, compact ? 5 : 11).map((id, i) => {
      const t = trackById(id)
      const qi = queue.indexOf(id)
      return <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '7px 4px', borderTop: i ? '1px solid rgba(255,255,255,.08)' : 'none' }}>
        <button className="pbtn" onClick={still ? undefined : () => playAt(qi)} style={{ display: 'flex', gap: 12, alignItems: 'center', flex: 1, minWidth: 0, textAlign: 'left', color: ink }}>
          <Art src={cover(id)} size={42} radius={6} />
          <div style={{ minWidth: 0 }}><div className="ell" style={{ fontSize: 14, fontWeight: 600 }}>{t.title}</div><div className="ell" style={{ fontSize: 12, opacity: 0.6 }}>{t.artist} · {fmt(t.duration)}</div></div>
        </button>
        <button className="pbtn" aria-label={`Move ${t.title} up`} onClick={still ? undefined : () => moveInQueue(qi, Math.max(index + 1, qi - 1))} style={{ width: 30, height: 30, color: ink, opacity: 0.55 }}><Icon name="grip" size={18} /></button>
      </div>
    })}
  </div>
}

function QueueFocus({ tr }: { tr: Track }) {
  return <div style={{ height: '100%', background: 'linear-gradient(#15171c, #0c0d10)', color: '#fff', display: 'flex', flexDirection: 'column' }}>
    <StatusBar light /><TopBar label="Queue" />
    <div style={{ margin: '12px 16px 0', padding: 14, borderRadius: 22, background: `linear-gradient(135deg, color-mix(in srgb, ${tr.palette.bg} 85%, #000), color-mix(in srgb, ${tr.palette.accent} 30%, #000))` }}>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}><Cover tr={tr} size={84} dflt={10} style={{ boxShadow: 'none' }} /><div style={{ flex: 1, minWidth: 0 }}><Titles tr={tr} size={18} /></div></div>
      <div style={{ marginTop: 10 }}><ProgressBar color="#fff" compact /></div>
      <Controls color="#fff" size={0.72} playFill="#fff" playInk="#111" />
    </div>
    <div className="vscroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '16px 18px 26px' }}><QueueList /></div>
  </div>
}

function OrbitGlass({ tr }: { tr: Track }) {
  const queue = usePlayer((s) => s.queue)
  const index = usePlayer((s) => s.index)
  const prev = queue[(index - 1 + queue.length) % queue.length], nxt = queue[(index + 1) % queue.length]
  return <div style={{ height: '100%', background: `radial-gradient(90% 60% at 50% 35%, color-mix(in srgb, ${tr.palette.bg} 70%, #3a3f48), #0d0f12)`, color: '#fff', display: 'flex', flexDirection: 'column' }}>
    <StatusBar light /><TopBar />
    <div style={{ position: 'relative', height: 330, display: 'grid', placeItems: 'center', marginTop: 16 }}>
      <img src={cover(prev)} alt="" style={{ position: 'absolute', left: -46, width: 96, height: 96, borderRadius: '50%', opacity: 0.45, filter: 'blur(1px)' }} />
      <img src={cover(nxt)} alt="" style={{ position: 'absolute', right: -46, width: 96, height: 96, borderRadius: '50%', opacity: 0.45, filter: 'blur(1px)' }} />
      <div style={{ position: 'relative', width: 300, height: 300, borderRadius: '50%', background: 'rgba(255,255,255,.08)', backdropFilter: 'blur(20px)', border: '1px solid rgba(255,255,255,.25)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,.35), 0 30px 60px rgba(0,0,0,.4)', display: 'grid', placeItems: 'center' }}>
        <WithPosition>{(pos, t) => {
          const R = 141, C = 2 * Math.PI * R
          return <svg width="300" height="300" style={{ position: 'absolute', inset: 0 }} aria-hidden>
            <circle cx="150" cy="150" r={R} fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="5" />
            <circle cx="150" cy="150" r={R} fill="none" stroke={tr.palette.accent} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(C * pos) / t.duration} ${C}`} transform="rotate(-90 150 150)" style={{ transition: 'stroke-dasharray .25s linear' }} />
          </svg>
        }}</WithPosition>
        <img src={cover(tr.id)} alt="" style={{ width: 240, height: 240, borderRadius: '50%', objectFit: 'cover' }} />
      </div>
    </div>
    <Stack style={{ padding: '0 28px 34px', marginTop: 'auto' }}>
      <Titles tr={tr} center size={22} /><ProgressBar color={tr.palette.accent} options={{ style: 'thinLine' }} /><Controls color="#fff" playFill="rgba(255,255,255,.9)" playInk="#111" /><Footer />
    </Stack>
  </div>
}

function PortraitCinema({ tr }: { tr: Track }) {
  const { still } = usePhone()
  const playing = usePlayer((s) => s.playing) && !still
  return <div style={{ height: '100%', background: darkBase(tr), color: '#fff', display: 'flex', flexDirection: 'column' }}>
    <StatusBar light /><TopBar />
    <div style={{ margin: '10px 26px 0', position: 'relative' }}>
      <img src={cover(tr.id)} alt="" style={{ width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', borderRadius: 18, display: 'block', boxShadow: '0 30px 60px rgba(0,0,0,.5)' }} />
      <div style={{ position: 'absolute', inset: 'auto 0 0 0', padding: '60px 18px 16px', borderRadius: '0 0 18px 18px', background: 'linear-gradient(transparent, rgba(0,0,0,.75))' }}>
        <Titles tr={tr} size={24} like={false} />
      </div>
    </div>
    <CurrentLyric style={{ padding: '16px 26px 0', opacity: playing ? 1 : 0.7 }} />
    <Stack style={{ padding: '0 26px 30px', marginTop: 'auto' }} gap={12}>
      <ProgressBar color={tr.palette.accent} compact />
      <Controls color="#fff" playFill={tr.palette.accent} playInk={tr.palette.bg} size={0.9} />
    </Stack>
  </div>
}

function SoftTouch({ tr }: { tr: Track }) {
  const { r } = usePhone()
  const ink = 'var(--text)'
  const raised = (rad: number): CSSProperties => ({ borderRadius: rad, background: 'var(--card)',
    boxShadow: r.dark ? '10px 10px 24px rgba(0,0,0,.45), -8px -8px 20px rgba(255,255,255,.05)' : '10px 10px 24px rgba(0,0,0,.12), -10px -10px 22px rgba(255,255,255,.9)' })
  return <div style={{ height: '100%', background: r.dark ? 'var(--canvas)' : `linear-gradient(160deg, color-mix(in srgb, var(--accent) 10%, #f6f2ef), #efe9e6)`, color: ink, display: 'flex', flexDirection: 'column' }}>
    <StatusBar /><TopBar light={false} />
    <div style={{ display: 'grid', placeItems: 'center', marginTop: 24 }}>
      <div style={{ ...raised(999), padding: 16 }}><img src={cover(tr.id)} alt="" style={{ width: 250, height: 250, borderRadius: '50%', objectFit: 'cover', display: 'block' }} /></div>
    </div>
    <Stack style={{ padding: '0 26px 34px', marginTop: 'auto' }} gap={20}>
      <Titles tr={tr} ink={ink} center size={22} />
      <div style={{ ...raised(18), padding: '12px 16px' }}><ProgressBar color="var(--accent)" labelColor="var(--text2)" /></div>
      <Controls color={ink as string} playFill="var(--accent)" playInk="#fff" />
      <Footer ink={ink as string} />
    </Stack>
  </div>
}

const LAYOUTS: Record<PlayerStyle, (p: { tr: Track }) => ReactNode> = {
  cinematic: Cinematic, classic: Classic, vinyl: Vinyl, glass: GlassDock, essentialOLED: EssentialOLED, fullBleed: FullBleed,
  typographyFirst: TypographyOLED, hiFiStudio: HiFi, lyricsFirst: LyricsFirst, queueFocus: QueueFocus, orbitGlass: OrbitGlass,
  portraitCinema: PortraitCinema, softTouch: SoftTouch,
}

// MARK: The sheet

/** Lyrics and the queue, over any layout. */
function Pane({ tr }: { tr: Track }) {
  const { pane, setPane } = usePhone()
  if (pane === 'player') return null
  return <div className="pane" style={{ position: 'absolute', inset: 0, background: `color-mix(in srgb, ${tr.palette.bg} 55%, rgba(0,0,0,.9))`, backdropFilter: 'blur(30px)', color: '#fff', display: 'flex', flexDirection: 'column', zIndex: 5 }}>
    <StatusBar light />
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 20px 12px' }}>
      <button className="pbtn" aria-label="Back to player" onClick={() => setPane('player')} style={{ width: 32, height: 32, color: '#fff', flex: 'none' }}><Icon name="chevronDown" size={22} /></button>
      <Art src={cover(tr.id)} size={48} radius={8} />
      <div style={{ flex: 1, minWidth: 0 }}><Titles tr={tr} size={16} /></div>
    </div>
    <div style={{ flex: 1, minHeight: 0, overflowY: pane === 'queue' ? 'auto' : 'hidden', padding: pane === 'queue' ? '0 18px' : 0 }} className="vscroll">
      {pane === 'lyrics' ? <LyricsView tr={tr} /> : <QueueList />}
    </div>
    <Stack style={{ padding: '10px 24px 26px' }} gap={12}>
      <ProgressBar color="#fff" compact /><Controls color="#fff" size={0.75} playFill="#fff" playInk="#111" />
      <Footer />
    </Stack>
  </div>
}

function Chips<K extends string>({ title, options, value, onPick, disabled }: { title: string; options: { id: K; title: string }[]; value: K; onPick: (k: K) => void; disabled?: (k: K) => string | null }) {
  return <div style={{ marginTop: 14 }}>
    <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.6, marginBottom: 7, textTransform: 'uppercase', letterSpacing: 1 }}>{title}</div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {options.map((o) => {
        const why = disabled?.(o.id)
        return <button key={o.id} className="pbtn" title={why ?? undefined} disabled={!!why} onClick={() => onPick(o.id)}
          style={{ padding: '6px 10px', borderRadius: 99, fontSize: 12, fontWeight: 600, opacity: why ? 0.35 : 1,
            background: o.id === value ? 'var(--accent)' : 'rgba(255,255,255,.1)', color: o.id === value ? '#111' : '#fff' }}>{o.title}</button>
      })}
    </div>
  </div>
}

function AppearanceMenu() {
  const { a, setMenu } = usePhone()
  return <div style={{ position: 'absolute', inset: 0, zIndex: 8, background: 'rgba(0,0,0,.4)' }} onClick={() => setMenu(false)}>
    <div onClick={(e) => e.stopPropagation()} className="vscroll" style={{ position: 'absolute', left: 8, right: 8, bottom: 8, maxHeight: '72%', overflowY: 'auto', borderRadius: 30, padding: '10px 18px 22px',
      background: 'rgba(28,28,32,.92)', backdropFilter: 'blur(30px)', color: '#fff', border: '1px solid rgba(255,255,255,.12)' }}>
      <div style={{ width: 40, height: 5, borderRadius: 9, background: 'rgba(255,255,255,.3)', margin: '0 auto 10px' }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>Player Appearance</div>
        <button className="pbtn" onClick={() => setMenu(false)} style={{ color: 'var(--accent)', fontWeight: 700, fontSize: 15 }}>Done</button>
      </div>
      <Chips title="Layout" options={PLAYER_STYLES} value={a.player} onPick={(player) => setAppearance({ player })} />
      <Chips title="Progress bar" options={PROGRESS_STYLES} value={a.progress.style} onPick={(style) => setAppearance({ progress: { ...a.progress, style } })} />
      <Chips title="Controls" options={CONTROL_STYLES} value={a.controls} onPick={(controls) => setAppearance({ controls })} />
      <Chips title="Artwork" options={ARTWORK_SHAPES} value={a.artwork} onPick={(artwork) => setAppearance({ artwork })} disabled={(k) => artworkIncompatibility(k, a.player)} />
    </div>
  </div>
}

export function NowPlaying() {
  const { a, menu, pane, setPane } = usePhone()
  const tr = useNowTrack()
  const Layout = LAYOUTS[a.player]
  // Lyrics First opens on lyrics, Queue Focus on the queue: their own pane is the layout.
  useEffect(() => {
    if ((a.player === 'lyricsFirst' && pane === 'lyrics') || (a.player === 'queueFocus' && pane === 'queue')) setPane('player')
  }, [a.player, pane, setPane])
  return <div style={{ position: 'absolute', inset: 0 }}>
    <Layout tr={tr} />
    <Pane tr={tr} />
    {menu && <AppearanceMenu />}
  </div>
}

export { LAYOUTS as PLAYER_LAYOUTS, QueueList, LyricsView }
