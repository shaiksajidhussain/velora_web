// Gallery thumbnails, generated from the same phone components as the live preview.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Phone, type PhoneProps } from '../phone/Phone'
import { PhoneContext, type PhoneCtx } from '../phone/context'
import { type Appearance, resolveTheme, useAppearance } from '../engine/appearance'
import { backgroundLayer } from '../engine/backgrounds'
import { rgba, toHex } from '../engine/color'
import type { Option } from '../engine/definitions'

/** Mounts its children once they come near the viewport, and keeps the space until then. */
export function Lazy({ height, children, margin = '400px' }: { height: number; children: ReactNode; margin?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (on || !ref.current) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect() } }, { rootMargin: margin })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [on, margin])
  return <div ref={ref} style={{ minHeight: height }}>{on ? children : null}</div>
}

/** A still, frameless phone, cropped to its top: one gallery tile's picture. */
export function Thumb({ override, width = 150, crop = 620, ...rest }: Omit<PhoneProps, 'still' | 'frame'> & { override: Partial<Appearance> }) {
  const h = (crop * width) / 390
  return <div className="thumb" style={{ height: h }}>
    <Lazy height={h}><Phone override={override} width={width} crop={crop} still frame={false} {...rest} /></Lazy>
  </div>
}

/** A context for a single part (a progress bar, the controls, a mini player) outside a phone. */
export function PartsProvider({ override, children, still = false, dark }: { override?: Partial<Appearance>; children: ReactNode; still?: boolean; dark?: boolean }) {
  const shared = useAppearance()
  const a = useMemo(() => ({ ...shared, ...override }), [shared, override])
  const r = useMemo(() => resolveTheme(a, 't1'), [a])
  const noop = () => {}
  const ctx: PhoneCtx = { a, r, still, screen: 'home', go: noop, playerOpen: false, pane: 'player', openPlayer: noop, closePlayer: noop, setPane: noop, menu: false, setMenu: noop }
  return <PhoneContext.Provider value={ctx}>
    <div style={{ '--canvas': toHex(r.canvas), '--elevated': toHex(r.elevated), '--accent': toHex(r.accent), '--text': dark ? '#fff' : r.text, '--text2': r.text2, '--text3': r.text3,
      '--hairline': r.hairline, '--card': r.card, '--accent-soft': rgba(r.accent, 0.18), color: dark ? '#fff' : r.text } as React.CSSProperties}>{children}</div>
  </PhoneContext.Provider>
}

/** A theme as a small swatch: its canvas, a card and the accent. */
export function ThemeSwatch({ override }: { override: Partial<Appearance> }) {
  const shared = useAppearance()
  const a = { ...shared, ...override, background: 'themeCanvas' as const }
  const r = resolveTheme(a, 't1')
  return <div className="swatch" style={{ background: r.canvasFill }}>
    <div style={{ position: 'absolute', left: 10, right: 10, top: 10, height: 18, borderRadius: 6, background: r.card }} />
    <div style={{ position: 'absolute', left: 10, top: 34, width: 34, height: 34, borderRadius: 8, background: r.card }} />
    <div style={{ position: 'absolute', left: 50, top: 40, right: 24, height: 6, borderRadius: 3, background: r.text, opacity: 0.8 }} />
    <div style={{ position: 'absolute', left: 50, top: 52, right: 44, height: 5, borderRadius: 3, background: r.text2 }} />
    <div style={{ position: 'absolute', right: 10, bottom: 10, width: 22, height: 22, borderRadius: 99, background: toHex(r.accent) }} />
  </div>
}

export function BackgroundSwatch({ override }: { override: Partial<Appearance> }) {
  const shared = useAppearance()
  const a = { ...shared, ...override }
  const r = resolveTheme(a, 't1')
  const l = backgroundLayer(a.background, r.accent, r.canvasFill, r.dark, a.bgIntensity, a.bgBrightness, 't1')
  return <div className="swatch" style={{ background: l?.base ?? r.canvasFill, aspectRatio: 0.75 }}>
    {l && l.image !== 'none' && <div style={{ position: 'absolute', inset: 0, backgroundImage: l.image, backgroundSize: 'cover', opacity: l.opacity, filter: l.filter }} />}
  </div>
}

/** A grid of tiles, one per option, each with its picture. */
export function Gallery<K extends string>({ options, value, onPick, picture, wide, label }: {
  options: Option<K>[]; value: K; onPick: (k: K) => void; picture: (k: K) => ReactNode; wide?: boolean; label: string
}) {
  return <div className={`gallery${wide ? ' wide' : ''}`} role="group" aria-label={label}>
    {options.map((o) => <button key={o.id} className="tile" aria-pressed={o.id === value} onClick={() => onPick(o.id)} title={o.summary}>
      {picture(o.id)}
      <div><div className="t">{o.title}</div>{o.summary && <div className="s">{o.summary}</div>}</div>
    </button>)}
  </div>
}
