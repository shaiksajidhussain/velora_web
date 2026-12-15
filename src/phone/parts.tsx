// The pieces every screen shares: artwork, the progress bar studio, the control studio, the mini
// player, the tab bar, the status bar and the app header.
import { memo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { usePhone } from './context'
import { Eclipse, Icon } from './Icon'
import { cover } from '../demo/artwork'
import { fmt, trackById, type Track } from '../demo/content'
import {
  cycleRepeat, next, pause, play, previous, seek, setShuffle, toggleLike, usePlayer, usePosition, useCurrentTrack,
} from '../engine/player'
import type { ProgressOptions } from '../engine/definitions'

export const Art = memo(function Art({ src, size, radius = 10, style, round, ratio }: {
  src: string; size?: number | string; radius?: number; style?: CSSProperties; round?: boolean; ratio?: number
}) {
  return (
    <img src={src} alt="" draggable={false} decoding="async" loading="lazy"
      style={{ width: size ?? '100%', aspectRatio: ratio ?? 1, height: 'auto', objectFit: 'cover', display: 'block', flex: 'none',
        borderRadius: round ? '50%' : radius, ...style }} />
  )
})

/** The playback position: live while playing, or the still frame thumbnails use. */
export function WithPosition({ children }: { children: (pos: number, track: Track) => ReactNode }) {
  const { still } = usePhone()
  return still ? <>{children(64, trackById('t1'))}</> : <LivePosition>{children}</LivePosition>
}
function LivePosition({ children }: { children: (pos: number, track: Track) => ReactNode }) {
  const pos = usePosition()
  const track = useCurrentTrack()
  return <>{children(pos, track)}</>
}

export function useNowTrack(): Track {
  const { still } = usePhone()
  const live = useCurrentTrack()
  return still ? trackById('t1') : live
}

// MARK: Progress Bar Studio

const WAVE = Array.from({ length: 48 }, (_, i) => 0.35 + 0.65 * Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.21)))
const SPECTRUM = Array.from({ length: 36 }, (_, i) => 0.25 + 0.75 * ((Math.sin(i * 1.7) + 1) / 2) * (0.6 + 0.4 * Math.cos(i * 0.4)))

export function ProgressBar({ options, color, track: trackColor, labelColor, compact }: {
  options?: Partial<ProgressOptions>; color?: string; track?: string; labelColor?: string; compact?: boolean
}) {
  const { a, still } = usePhone()
  const o = { ...a.progress, ...options }
  const accent = o.accentHex ?? color ?? 'var(--accent)'
  const rail = trackColor ?? 'color-mix(in srgb, currentColor 22%, transparent)'
  const [drag, setDrag] = useState<number | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  return (
    <WithPosition>
      {(pos, tr) => {
        const f = drag ?? pos / tr.duration
        const frac = (e: React.PointerEvent) => {
          const b = ref.current!.getBoundingClientRect()
          if (o.style === 'circular') {
            const ang = Math.atan2(e.clientY - (b.top + b.height / 2), e.clientX - (b.left + b.width / 2)) + Math.PI / 2
            return ((ang + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2)
          }
          return Math.min(1, Math.max(0, (e.clientX - b.left) / b.width))
        }
        const handlers = still ? {} : {
          onPointerDown: (e: React.PointerEvent) => { (e.target as Element).setPointerCapture?.(e.pointerId); setDrag(frac(e)) },
          onPointerMove: (e: React.PointerEvent) => { if (drag !== null) setDrag(frac(e)) },
          onPointerUp: (e: React.PointerEvent) => { seek(frac(e) * tr.duration); setDrag(null) },
          onPointerCancel: () => setDrag(null),
        }
        const th = o.thickness
        const labels = o.timeLabels !== 'hidden' && o.style !== 'circular' && (
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: compact ? 10 : 11.5, fontVariantNumeric: 'tabular-nums',
            color: labelColor ?? 'color-mix(in srgb, currentColor 60%, transparent)', marginTop: 7, fontWeight: 500 }}>
            <span>{fmt(f * tr.duration)}</span>
            <span>{o.timeLabels === 'elapsedAndTotal' ? fmt(tr.duration) : '-' + fmt(tr.duration * (1 - f))}</span>
          </div>
        )
        // No width/left transition: the position updates 4x a second (sub-pixel steps), and animating layout properties forced a layout every frame.
        const ease = 'none'
        let bar: ReactNode
        switch (o.style) {
          case 'classic':
            bar = <div style={{ position: 'relative', height: Math.max(4, th), borderRadius: 99, background: rail }}>
              <div style={{ position: 'absolute', inset: 0, width: `${f * 100}%`, borderRadius: 99, background: accent, transition: ease }} />
              {o.showsThumb && <div style={{ position: 'absolute', top: '50%', left: `${f * 100}%`, width: 16, height: 16, marginLeft: -8, marginTop: -8,
                borderRadius: 99, background: '#fff', boxShadow: '0 1px 4px rgba(0,0,0,.35)', transition: ease }} />}
            </div>
            break
          case 'thinLine': {
            const h = drag !== null ? th + 6 : th + 2
            bar = <div style={{ position: 'relative', height: 14, display: 'flex', alignItems: 'center' }}>
              <div style={{ position: 'relative', width: '100%', height: h / 2.3, borderRadius: 99, background: rail, transition: 'height .2s' }}>
                <div style={{ position: 'absolute', inset: 0, width: `${f * 100}%`, borderRadius: 99, background: accent, transition: ease }} />
              </div>
              {o.showsThumb && drag !== null && <div style={{ position: 'absolute', left: `${f * 100}%`, width: 12, height: 12, marginLeft: -6, borderRadius: 99, background: accent }} />}
            </div>
            break
          }
          case 'wave':
          case 'spectrum': {
            const bars = o.style === 'wave' ? WAVE : SPECTRUM
            bar = <div style={{ display: 'flex', alignItems: o.style === 'wave' ? 'center' : 'flex-end', gap: o.style === 'wave' ? 2 : 3, height: 18 + th * 1.4 }}>
              {bars.map((v, i) => <div key={i} style={{ flex: 1, height: `${v * 100}%`, borderRadius: 2,
                background: i / bars.length <= f ? accent : rail }} />)}
            </div>
            break
          }
          case 'capsule':
            bar = <div style={{ position: 'relative', height: 10 + th * 1.4, borderRadius: 99, background: rail, overflow: 'hidden' }}>
              <div style={{ position: 'absolute', inset: 0, width: `${f * 100}%`, background: accent, borderRadius: 99, transition: ease }} />
            </div>
            break
          case 'dots':
            bar = <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: 14 }}>
              {Array.from({ length: 24 }, (_, i) => <div key={i} style={{ width: 6, height: 6, borderRadius: 9,
                background: i / 23 <= f ? accent : rail, transform: Math.round(f * 23) === i ? 'scale(1.6)' : 'none' }} />)}
            </div>
            break
          case 'segmented':
            bar = <div style={{ display: 'flex', gap: 4, height: Math.max(4, th) }}>
              {Array.from({ length: 10 }, (_, i) => <div key={i} style={{ flex: 1, borderRadius: 3, background: rail, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${Math.min(1, Math.max(0, f * 10 - i)) * 100}%`, background: accent }} /></div>)}
            </div>
            break
          case 'circular': {
            const R = compact ? 26 : 46, sw = Math.max(3, th * 0.8), C = 2 * Math.PI * R
            bar = <div style={{ display: 'grid', placeItems: 'center' }}>
              <svg width={R * 2 + sw * 2} height={R * 2 + sw * 2} style={{ display: 'block' }}>
                <circle cx={R + sw} cy={R + sw} r={R} fill="none" stroke={rail} strokeWidth={sw} />
                <circle cx={R + sw} cy={R + sw} r={R} fill="none" stroke={accent} strokeWidth={sw} strokeLinecap="round"
                  strokeDasharray={`${C * f} ${C}`} transform={`rotate(-90 ${R + sw} ${R + sw})`} />
                <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fill="currentColor" fontSize={compact ? 11 : 15} fontWeight={600}>{fmt(f * tr.duration)}</text>
              </svg>
            </div>
            break
          }
          case 'silkCurve': {
            const d = 'M0 14 C 80 2, 160 24, 240 12 S 330 4, 400 14'
            bar = <svg viewBox="0 0 400 28" preserveAspectRatio="none" style={{ width: '100%', height: 22 + th, display: 'block', overflow: 'visible' }}>
              <path d={d} fill="none" stroke={rail} strokeWidth={th * 0.7} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              <path d={d} fill="none" stroke={accent} strokeWidth={th * 0.7 + 1} strokeLinecap="round" pathLength={1}
                strokeDasharray={`${f} 1`} vectorEffect="non-scaling-stroke" />
            </svg>
            break
          }
        }
        return (
          <div className="pb" style={{ touchAction: 'none', cursor: still ? undefined : 'pointer' }}>
            <div ref={ref} {...handlers} role="slider" aria-label="Song position" aria-valuemin={0} aria-valuemax={Math.round(tr.duration)}
              aria-valuenow={Math.round(f * tr.duration)} tabIndex={still ? -1 : 0}
              onKeyDown={(e) => { if (e.key === 'ArrowRight') seek(pos + 5); if (e.key === 'ArrowLeft') seek(pos - 5) }}
              style={{ padding: '6px 0' }}>{bar}</div>
            {labels}
          </div>
        )
      }}
    </WithPosition>
  )
}

// MARK: Player Control Studio

export function Controls({ color = 'currentColor', size = 1, extras = true, playFill, playInk }: {
  color?: string; size?: number; extras?: boolean; playFill?: string; playInk?: string
}) {
  const { a, still } = usePhone()
  const playing = usePlayer((s) => s.playing) && !still
  const shuffle = usePlayer((s) => s.shuffle)
  const repeat = usePlayer((s) => s.repeat)
  const style = a.controls
  const density = a.density === 'compact' || style === 'compact' ? 0.82 : a.density === 'spacious' ? 1.12 : 1
  const k = size * density
  const fill = playFill ?? (style === 'minimal' ? 'transparent' : color === 'currentColor' ? 'var(--text)' : color)
  const ink = playInk ?? 'var(--canvas)'
  const key = (dia: number): CSSProperties => {
    const base: CSSProperties = { width: dia, height: dia, borderRadius: 99, display: 'grid', placeItems: 'center', color }
    if (style === 'circular') return { ...base, border: `1.5px solid color-mix(in srgb, ${color} 45%, transparent)` }
    if (style === 'glass') return { ...base, background: 'rgba(255,255,255,.14)', backdropFilter: 'blur(14px)', border: '1px solid rgba(255,255,255,.22)' }
    if (style === 'softTouch') return { ...base, background: 'var(--card)', boxShadow: '6px 6px 14px rgba(0,0,0,.28), -5px -5px 12px rgba(255,255,255,.07)' }
    return base
  }
  const btn = (icon: string, dia: number, ic: number, on: () => void, label: string, active?: boolean) => (
    <button className="pbtn" aria-label={label} onClick={still ? undefined : on} style={key(dia)}>
      <Icon name={icon} size={ic} color={active ? 'var(--accent)' : color} weight={style === 'minimal' ? 1.4 : 2} />
    </button>
  )
  const playKey: CSSProperties = style === 'minimal'
    ? { color, width: 70 * k, height: 70 * k }
    : style === 'classic' || style === 'compact'
      ? { background: fill, color: ink, width: 70 * k, height: 70 * k, boxShadow: '0 8px 24px rgba(0,0,0,.25)' }
      : { ...key(76 * k), background: style === 'glass' ? 'rgba(255,255,255,.24)' : style === 'softTouch' ? 'var(--accent)' : 'transparent', color: style === 'softTouch' ? '#fff' : color }
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 * k, padding: `0 ${extras ? 0 : 18}px` }}>
      {extras && btn('shuffle', 40 * k, 21 * k, () => setShuffle(!shuffle), 'Shuffle', shuffle)}
      {btn('prev', 54 * k, 30 * k, previous, 'Previous')}
      <button className="pbtn" aria-label={playing ? 'Pause' : 'Play'} onClick={still ? undefined : () => (playing ? pause() : play())}
        style={{ borderRadius: 99, display: 'grid', placeItems: 'center', ...playKey }}>
        <Icon name={playing ? 'pause' : 'play'} size={34 * k} color="currentColor" style={{ marginLeft: playing ? 0 : 3 * k }} />
      </button>
      {btn('next', 54 * k, 30 * k, next, 'Next')}
      {extras && (
        <button className="pbtn" aria-label={`Repeat ${repeat}`} onClick={still ? undefined : cycleRepeat} style={{ ...key(40 * k), position: 'relative' }}>
          <Icon name="repeat" size={21 * k} color={repeat !== 'off' ? 'var(--accent)' : color} weight={style === 'minimal' ? 1.4 : 2} />
          {repeat === 'one' && <span style={{ position: 'absolute', top: 4, right: 4, fontSize: 9, fontWeight: 800, color: 'var(--accent)' }}>1</span>}
        </button>
      )}
    </div>
  )
}

export function LikeButton({ id, color = 'currentColor', size = 24 }: { id: string; color?: string; size?: number }) {
  const { still } = usePhone()
  const liked = usePlayer((s) => s.liked.includes(id))
  return (
    <button className="pbtn" aria-label={liked ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={liked}
      onClick={still ? undefined : () => toggleLike(id)} style={{ color }}>
      <Icon name={liked ? 'heart' : 'heartLine'} size={size} color={liked ? 'var(--accent)' : color} />
    </button>
  )
}

export function Explicit() {
  return <span style={{ display: 'inline-grid', placeItems: 'center', width: 14, height: 14, borderRadius: 3, fontSize: 9, fontWeight: 800,
    background: 'color-mix(in srgb, currentColor 35%, transparent)', color: 'inherit', marginLeft: 6, verticalAlign: 1, flex: 'none' }}>E</span>
}

// MARK: Mini player

export function MiniPlayer() {
  const { a, r, still, openPlayer } = usePhone()
  const tr = useNowTrack()
  const playing = usePlayer((s) => s.playing) && !still
  const s = a.mini
  const tint = tr.palette.bg
  const surface: CSSProperties =
    s === 'liquidGlass' ? { background: r.dark ? 'rgba(40,40,46,.62)' : 'rgba(255,255,255,.66)', backdropFilter: 'blur(22px) saturate(1.6)',
      border: `1px solid ${r.dark ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.06)'}`, borderRadius: 26, margin: '0 14px', boxShadow: '0 10px 30px rgba(0,0,0,.25)' }
    : s === 'capsule' ? { background: r.dark ? 'rgba(34,34,38,.92)' : 'rgba(255,255,255,.95)', borderRadius: 99, margin: '0 auto', width: 220,
      boxShadow: '0 8px 24px rgba(0,0,0,.3)', border: `1px solid ${r.hairline}` }
    : s === 'edgeToEdge' ? { background: 'var(--card)', borderTop: `1px solid ${r.hairline}`, borderBottom: `1px solid ${r.hairline}`, borderRadius: 0 }
    : { background: `linear-gradient(90deg, ${tint}, color-mix(in srgb, ${tint} 75%, #000))`, borderRadius: 18, margin: '0 14px', color: tr.palette.ink }
  const ink = s === 'artworkTinted' ? tr.palette.ink : 'var(--text)'
  return (
    <div className="mini" role="button" tabIndex={still ? -1 : 0} aria-label={`Now playing: ${tr.title}. Open player`}
      onClick={still ? undefined : () => openPlayer()} onKeyDown={(e) => e.key === 'Enter' && openPlayer()}
      style={{ ...surface, display: 'flex', alignItems: 'center', gap: 10, padding: s === 'capsule' ? '5px 6px 5px 5px' : '7px 12px 7px 8px',
        cursor: still ? undefined : 'pointer', color: ink, position: 'relative', overflow: 'hidden' }}>
      <Art src={cover(tr.id)} size={s === 'capsule' ? 34 : 42} radius={s === 'capsule' ? 99 : 9} />
      {s !== 'capsule' ? (
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="ell" style={{ fontSize: 14.5, fontWeight: 600 }}>{tr.title}{tr.explicit && <Explicit />}</div>
          <div className="ell" style={{ fontSize: 12.5, opacity: 0.65 }}>{tr.artist}</div>
        </div>
      ) : <div className="ell" style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600 }}>{tr.title}</div>}
      <button className="pbtn" aria-label={playing ? 'Pause' : 'Play'} style={{ color: ink, width: 36, height: 36 }}
        onClick={(e) => { e.stopPropagation(); if (!still) (playing ? pause() : play()) }}>
        <Icon name={playing ? 'pause' : 'play'} size={s === 'capsule' ? 22 : 26} />
      </button>
      {s !== 'capsule' && (
        <button className="pbtn" aria-label="Next" style={{ color: ink, width: 36, height: 36 }} onClick={(e) => { e.stopPropagation(); if (!still) next() }}>
          <Icon name="next" size={26} />
        </button>
      )}
      {s !== 'capsule' && (
        <WithPosition>{(pos, t) => <div style={{ position: 'absolute', left: s === 'edgeToEdge' ? 0 : 16, right: s === 'edgeToEdge' ? 0 : 16, bottom: 0, height: 2,
          background: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
          <div style={{ height: '100%', width: `${(pos / t.duration) * 100}%`, background: a.progress.accentHex ?? 'var(--accent)' }} />
        </div>}</WithPosition>
      )}
    </div>
  )
}

// MARK: Chrome

export function StatusBar({ light }: { light?: boolean }) {
  const { a } = usePhone()
  const ios = a.platform === 'ios'
  return (
    <div className="status" style={{ color: light ? '#fff' : 'var(--text)', height: ios ? 54 : 40, padding: ios ? '18px 30px 0 40px' : '10px 22px 0 24px',
      fontFamily: ios ? undefined : 'var(--android-font)' }}>
      <span style={{ fontWeight: ios ? 600 : 500, fontSize: ios ? 16 : 14 }}>9:41</span>
      <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden><g fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5.5" width="3" height="6.5" rx="1" /><rect x="10" y="3" width="3" height="9" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" /></g></svg>
        <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden><path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0zM3.4 6.8a6.5 6.5 0 0 1 9.2 0l-1.4 1.4a4.5 4.5 0 0 0-6.4 0zM1 4.4a9.9 9.9 0 0 1 14 0l-1.4 1.4a7.9 7.9 0 0 0-11.2 0z" fill="currentColor" /></svg>
        {ios
          ? <svg width="27" height="13" viewBox="0 0 27 13" aria-hidden><rect x=".5" y=".5" width="23" height="12" rx="3.8" fill="none" stroke="currentColor" opacity=".4" /><rect x="2" y="2" width="20" height="9" rx="2.4" fill="currentColor" /><rect x="24.5" y="4.5" width="1.6" height="4" rx=".8" fill="currentColor" opacity=".4" /></svg>
          : <svg width="12" height="16" viewBox="0 0 12 16" aria-hidden><rect x="3.5" y=".5" width="5" height="2" rx=".5" fill="currentColor" /><rect x=".5" y="2" width="11" height="13.5" rx="1.6" fill="currentColor" /></svg>}
      </span>
    </div>
  )
}

/** The web app adds a Radio tab to the phone bar; the marketing demo keeps its three. */
export const tabOptions = { radio: false, output: true }
export function TabBar() {
  const { a, r, screen, go, still } = usePhone()
  const tap = (s: typeof screen) => (still ? undefined : () => go(s))
  if (a.platform === 'android') {
    const tabs: [typeof screen, string, string][] = [['home', 'home', 'Home'], ['explore', 'explore', 'Explore'], ['radio', 'radio', 'Radio'], ['library', 'library', 'Library'], ['search', 'search', 'Search']]
    return (
      <nav className="tabs-android" style={{ background: r.dark ? 'rgba(24,24,28,.82)' : 'rgba(250,250,250,.86)', backdropFilter: r.blur ? 'blur(20px)' : undefined,
        border: `1px solid ${r.hairline}` }}>
        {tabs.map(([id, icon, label]) => {
          const on = screen === id
          return (
            <button key={id} className="pbtn tab-a" onClick={tap(id)} aria-current={on ? 'page' : undefined}>
              <span style={{ display: 'grid', placeItems: 'center', width: 58, height: 32, borderRadius: 99,
                background: on ? 'color-mix(in srgb, var(--accent) 22%, transparent)' : 'transparent' }}>
                <Icon name={icon} size={22} color={on ? 'var(--accent)' : 'var(--text2)'} />
              </span>
              <span style={{ fontSize: 11.5, fontWeight: on ? 700 : 500, color: on ? 'var(--accent)' : 'var(--text2)' }}>{label}</span>
            </button>
          )
        })}
      </nav>
    )
  }
  const tabs: [typeof screen, string, string][] = tabOptions.radio ? [['home', 'home', 'Home'], ['explore', 'explore', 'Explore'], ['radio', 'radio', 'Radio'], ['library', 'library', 'Library']] : [['home', 'home', 'Home'], ['explore', 'explore', 'Explore'], ['library', 'library', 'Library']]
  const glass: CSSProperties = { background: r.dark ? 'rgba(30,30,34,.62)' : 'rgba(255,255,255,.7)', backdropFilter: 'blur(24px) saturate(1.7)',
    border: `1px solid ${r.dark ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.06)'}`, boxShadow: '0 10px 30px rgba(0,0,0,.22)' }
  return (
    <nav className="tabs-ios">
      <div style={{ ...glass, display: 'flex', borderRadius: 99, padding: 4, flex: 1 }}>
        {tabs.map(([id, icon, label]) => {
          const on = screen === id
          return (
            <button key={id} className="pbtn tab-i" aria-label={label} onClick={tap(id)} aria-current={on ? 'page' : undefined}
              style={{ background: on ? (r.dark ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.06)') : 'transparent', color: on ? 'var(--accent)' : 'var(--text)' }}>
              <Icon name={icon} size={23} />
              <span style={{ fontSize: 10.5, fontWeight: 600 }}>{label}</span>
            </button>
          )
        })}
      </div>
      <button className="pbtn" aria-label="Search" onClick={tap('search')} style={{ ...glass, width: 62, height: 62, borderRadius: 99, display: 'grid', placeItems: 'center',
        color: screen === 'search' ? 'var(--accent)' : 'var(--text)' }}>
        <Icon name="search" size={24} />
      </button>
    </nav>
  )
}

/** The Home header: wordmark, then the palette and profile capsule. */
export function AppHeader({ onPalette }: { onPalette?: () => void }) {
  const { r, go, still } = usePhone()
  return (
    <div className="app-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 18px 0 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        <Eclipse size={30} />
        <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: '0.55em', color: 'var(--text)' }}>VELORA</span>
      </div>
      <div style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 99, background: r.dark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.05)', border: `1px solid ${r.hairline}` }}>
        <button className="pbtn" aria-label="Appearance" onClick={still ? undefined : onPalette} style={{ width: 40, height: 36, color: 'var(--accent)' }}><Icon name="palette" size={22} /></button>
        <button className="pbtn" aria-label="Profile" onClick={still ? undefined : () => go('profile')} style={{ width: 36, height: 36, borderRadius: 99, background: r.dark ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.08)', color: 'var(--text2)' }}><Icon name="person" size={18} /></button>
      </div>
    </div>
  )
}

export function ScreenTitle({ title, sub, serif }: { title: string; sub?: string; serif?: boolean }) {
  return (
    <div style={{ padding: '14px 18px 6px' }}>
      <h1 style={{ margin: 0, fontSize: 34, lineHeight: 1.05, fontWeight: serif ? 500 : 800, letterSpacing: serif ? -0.5 : -0.8, color: 'var(--text)',
        fontFamily: serif ? 'var(--serif)' : undefined }}>{title}</h1>
      {sub && <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>{sub}</div>}
    </div>
  )
}

export function Row({ children, gap = 12, pad = 18, style }: { children: ReactNode; gap?: number; pad?: number; style?: CSSProperties }) {
  return <div className="hscroll" style={{ display: 'flex', gap, padding: `0 ${pad}px`, overflowX: 'auto', scrollSnapType: 'x mandatory', scrollPaddingInline: pad, ...style }}>{children}</div>
}
