// Ten newer Home layouts from the iOS app (HomeLayoutsConcepts.swift): Monthly Pulse, Sound Index, Glass Console, Hello, Soft Press, Afterglow,
// Offset, Daylight, Orbit and Strata. Each has an opening of its own and a way of drawing the shelves under it. Nothing moves by itself.
import { type CSSProperties, type ReactNode } from 'react'
import { usePhone } from './context'
import { Art, Row } from './parts'
import { Icon } from './Icon'
import { itemArt } from '../demo/artwork'
import { trackById, type Item } from '../demo/content'
import { usePlayer, toggle, next, previous, setShuffle, toggleLike, playTrack } from '../engine/player'
import { S, useTap } from './home'
import { useMonth, type Month } from './stats'
import type { HomeStyle } from '../engine/definitions'

type K = Extract<HomeStyle, 'monthlyPulse' | 'soundIndex' | 'glassConsole' | 'hello' | 'softPress' | 'afterglow' | 'offset' | 'daylight' | 'orbit' | 'strata'>

const ORDER = ['picks', 'recent', 'yourStation', 'madeForYou', 'albums', 'daily', 'discovery'] as const
const TINT: Record<K, string> = { monthlyPulse: '#B02E32', soundIndex: '#FF7A1F', glassConsole: '#C8641F', hello: '#A0378C', softPress: '#4C5BD4', afterglow: '#2AA7B5', offset: '#000000', daylight: '#C25C6A', orbit: '#3F4C96', strata: '#2F8F6B' }
const pane = (radius: number, strength = 7): CSSProperties => ({ borderRadius: radius, background: `color-mix(in srgb, var(--text) ${strength}%, transparent)`, border: '0.8px solid color-mix(in srgb, var(--text) 11%, transparent)' })
const mix = (c: string, pct: number) => `color-mix(in srgb, ${c} ${pct}%, transparent)`
const ink = 'var(--canvas)'

/** The still light behind a layout. */
function Glow({ k }: { k: K }) {
  const t = TINT[k]
  const g: Partial<Record<K, string>> = {
    monthlyPulse: `radial-gradient(95% 70% at 100% 0%, ${mix(t, 70)}, transparent)`,
    soundIndex: `radial-gradient(85% 60% at 105% 12%, ${mix(t, 75)}, transparent), radial-gradient(80% 60% at 80% 105%, ${mix(t, 55)}, transparent)`,
    glassConsole: `radial-gradient(100% 70% at 0% 45%, ${mix(t, 75)}, transparent), radial-gradient(80% 60% at 100% 78%, ${mix(t, 50)}, transparent)`,
    hello: `radial-gradient(80% 60% at 10% 0%, ${mix(t, 65)}, transparent), radial-gradient(55% 45% at 75% 2%, ${mix('#C0603F', 45)}, transparent)`,
    afterglow: `radial-gradient(100% 70% at 20% 22%, ${mix(t, 55)}, transparent), radial-gradient(90% 60% at 95% 50%, ${mix('#2D4D9C', 50)}, transparent)`,
    daylight: `linear-gradient(to bottom, ${sky().map((c) => mix(c, 70)).join(',')}, transparent)`,
    orbit: `radial-gradient(100% 60% at 46% 30%, ${mix(t, 60)}, transparent)`,
    strata: `radial-gradient(100% 50% at 50% 0%, ${mix(t, 35)}, transparent)`,
  }
  if (!g[k]) return null
  return <div aria-hidden style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 640, background: g[k], pointerEvents: 'none', zIndex: -1 }} />
}

function sky(h = new Date().getHours()) { return h >= 5 && h < 11 ? ['#6FA8DC', '#F2C09A'] : h >= 11 && h < 17 ? ['#3D8BD9', '#8FD0E8'] : h >= 17 && h < 21 ? ['#4B3A7A', '#D9744F'] : ['#141A44', '#3A1C46'] }
const partOfDay = (h = new Date().getHours()) => h >= 5 && h < 12 ? 'Morning' : h >= 12 && h < 17 ? 'Afternoon' : h >= 17 && h < 22 ? 'Evening' : 'Night'

const feed = (): Item[] => ORDER.flatMap((k) => S[k]?.items ?? [])
const shelves = () => ORDER.map((k) => S[k]).filter((s) => s && s.items.length)

function Cover({ it, w, h, radius = 10, shadow }: { it: Item; w: number | string; h?: number; radius?: number; shadow?: string }) {
  return <Art src={itemArt(it)} size={w} radius={radius} ratio={h && typeof w === 'number' ? w / h : 1} style={shadow ? { boxShadow: shadow } : undefined} />
}
const Texts = ({ it, big, center }: { it: Item; big?: CSSProperties; center?: boolean }) => <div style={{ minWidth: 0, flex: 1, textAlign: center ? 'center' : undefined }}>
  <div className="ell" style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', ...big }}>{it.title}</div>
  <div className="ell" style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>{it.subtitle}</div>
</div>
function Tap({ it, children, style }: { it: Item; children: ReactNode; style?: CSSProperties }) {
  const tap = useTap()
  return <button className="pbtn card" onClick={tap(it)} style={{ display: 'block', textAlign: 'left', color: 'var(--text)', ...style }}>{children}</button>
}
function Key({ icon, label, size = 48, fill = mix('var(--text)', 10), color = 'var(--text)', onClick, style }: { icon: string; label: string; size?: number; fill?: string; color?: string; onClick: () => void; style?: CSSProperties }) {
  const { still } = usePhone()
  return <button className="pbtn" aria-label={label} onClick={still ? undefined : onClick} style={{ width: size, height: size, borderRadius: '50%', background: fill, color, display: 'grid', placeItems: 'center', flex: 'none', ...style }}><Icon name={icon as never} size={size * 0.4} /></button>
}
const Title = ({ text, size = 21, weight = 700, style }: { text: string; size?: number; weight?: number; style?: CSSProperties }) => <div style={{ padding: '8px 18px 12px', fontSize: size, fontWeight: weight, letterSpacing: -0.3, color: 'var(--text)', ...style }}>{text}</div>

/** Songs or cards in sideways pages of `per` rows. */
function Pages({ items, per, children }: { items: Item[]; per: number; children: (page: Item[], start: number) => ReactNode }) {
  const pages: Item[][] = []; for (let i = 0; i < items.length; i += per) pages.push(items.slice(i, i + per))
  return <Row gap={14}>{pages.map((p, i) => <div key={i} style={{ flex: '0 0 88%', maxWidth: 420, scrollSnapAlign: 'start' }}>{children(p, i * per)}</div>)}</Row>
}

/** Swipeable large cards with a pager under them. */
function Pager({ items, children }: { items: Item[]; children: (it: Item, i: number) => ReactNode }) {
  return <div className="hscroll" style={{ display: 'flex', gap: 10, overflowX: 'auto', scrollSnapType: 'x mandatory' }}>
    {items.map((it, i) => <div key={it.id + i} style={{ flex: '0 0 100%', scrollSnapAlign: 'start' }}>{children(it, i)}</div>)}
  </div>
}

// ----- rows

function IndexRow({ it }: { it: Item }) {
  return <Tap it={it} style={{ width: '100%', ...pane(18, 6) }}><div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '8px 14px 8px 8px' }}>
    <Cover it={it} w={96} h={62} radius={12} /><Texts it={it} big={{ fontSize: 16, fontWeight: 700 }} /><Icon name="chevronRight" size={14} /></div></Tap>
}
function PlayRow({ it }: { it: Item }) {
  return <Tap it={it} style={{ width: '100%' }}><div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
    <Cover it={it} w={64} radius={18} /><Texts it={it} big={{ fontSize: 16 }} />
    <span style={{ width: 42, height: 42, borderRadius: '50%', background: mix('var(--text)', 10), display: 'grid', placeItems: 'center' }}><Icon name="play" size={16} /></span></div></Tap>
}
function RoundRow({ it }: { it: Item }) {
  return <Tap it={it} style={{ width: '100%', ...pane(24, 8) }}><div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '10px 16px 10px 10px' }}>
    <Cover it={it} w={52} radius={26} /><Texts it={it} big={{ fontSize: 16 }} /><Icon name="chevronRight" size={14} /></div></Tap>
}

function RankedSongs({ items }: { items: Item[] }) {
  return <Pages items={items} per={4}>{(page, start) => page.map((it, o) => <Tap key={it.id + o} it={it} style={{ width: '100%' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '7px 0', borderBottom: '0.5px solid var(--hairline)' }}>
      <Cover it={it} w={46} radius={7} /><span style={{ minWidth: 22, fontSize: 17, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{start + o + 1}</span><Texts it={it} big={{ fontWeight: 500 }} /></div></Tap>)}</Pages>
}
function RankedCards({ items, numbered = true }: { items: Item[]; numbered?: boolean }) {
  return <Row gap={12}>{items.map((it, i) => <Tap key={it.id + i} it={it} style={{ flex: 'none', scrollSnapAlign: 'start' }}>
    <div style={{ position: 'relative', width: 142, height: 196, borderRadius: 18, overflow: 'hidden', color: '#fff' }}>
      <Art src={itemArt(it)} size={142} ratio={142 / 196} radius={0} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(0,0,0,.35), transparent 35%, transparent 50%, rgba(0,0,0,.82))' }} />
      {numbered && <div style={{ position: 'absolute', top: 2, left: 12, fontSize: 44, fontWeight: 800 }}>{i + 1}</div>}
      <div style={{ position: 'absolute', left: 12, right: 12, bottom: 12 }}><div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{it.title}</div>
        <div className="ell" style={{ fontSize: 12, opacity: 0.85 }}>{it.subtitle}</div></div>
    </div></Tap>)}</Row>
}

// ----- shelves under the opening

function Shelf({ k, s }: { k: K; s: { title: string; items: Item[] } }) {
  const items = s.items
  const head = k === 'soundIndex'
    ? <div style={{ padding: '8px 18px 12px' }}><div style={{ width: 48, height: 2, background: 'var(--accent)', marginBottom: 8 }} /><div className="ell" style={{ fontSize: 13, fontWeight: 700, letterSpacing: 3.5, textTransform: 'uppercase', color: 'var(--text)' }}>{s.title}</div></div>
    : k === 'afterglow' ? <Title text={s.title} size={15} weight={600} style={{ color: 'var(--text2)' }} />
    : k === 'offset' ? <Title text={s.title} size={26} weight={800} />
    : k === 'daylight' ? <Title text={s.title} size={22} weight={300} />
    : k === 'hello' ? <Title text={s.title} size={22} weight={600} />
    : <Title text={s.title} />
  const body = (() => {
    switch (k) {
      case 'monthlyPulse': return s.title && items.filter((x) => x.kind === 'single').length > items.length / 2 ? <RankedSongs items={items} /> : <RankedCards items={items} />
      case 'soundIndex': return <Pages items={items} per={3}>{(p) => <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 10 }}>{p.map((it, o) => <IndexRow key={it.id + o} it={it} />)}</div>}</Pages>
      case 'glassConsole': return <Row gap={12}>{items.map((it, o) => <Tap key={it.id + o} it={it} style={{ flex: 'none', width: 156, padding: 12, scrollSnapAlign: 'start', ...pane(28) }}>
        <Cover it={it} w={132} radius={18} /><div style={{ marginTop: 10 }}><Texts it={it} /></div></Tap>)}</Row>
      case 'hello': return <Pages items={items} per={3}>{(p) => <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 12 }}>{p.map((it, o) => <PlayRow key={it.id + o} it={it} />)}</div>}</Pages>
      case 'softPress': return <Row gap={18} style={{ padding: '10px 18px 16px' }}>{items.map((it, o) => <Tap key={it.id + o} it={it} style={{ flex: 'none', width: 160, padding: 12, scrollSnapAlign: 'start', ...soft(26) }}>
        <div style={{ padding: 8, width: 120, ...soft(22, true) }}><Cover it={it} w={120} radius={16} /></div><div style={{ marginTop: 10 }}><Texts it={it} /></div></Tap>)}</Row>
      case 'afterglow': return <Row gap={14}>{items.map((it, o) => <Tap key={it.id + o} it={it} style={{ flex: 'none', width: 108, scrollSnapAlign: 'start' }}>
        <Cover it={it} w={108} radius={16} /><div className="ell" style={{ fontSize: 12, fontWeight: 500, marginTop: 8 }}>{it.title}</div></Tap>)}</Row>
      case 'offset': return <Row gap={18} style={{ alignItems: 'flex-start' }}>{items.map((it, o) => { const large = o % 2 === 0, side = large ? 190 : 118
        return <Tap key={it.id + o} it={it} style={{ flex: 'none', width: side, marginTop: large ? 0 : 64, scrollSnapAlign: 'start' }}>
          <Art src={itemArt(it)} size={side} ratio={side / (large ? 230 : side)} radius={4} /><div style={{ marginTop: 8 }}><Texts it={it} /></div></Tap> })}</Row>
      case 'daylight': return <Pages items={items} per={3}>{(p) => <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 10 }}>{p.map((it, o) => <RoundRow key={it.id + o} it={it} />)}</div>}</Pages>
      case 'orbit': return <Row gap={14} style={{ alignItems: 'center' }}>{items.map((it, o) => { const side = o % 2 === 0 ? 132 : 100
        return <Tap key={it.id + o} it={it} style={{ flex: 'none', width: side, scrollSnapAlign: 'start' }}><Cover it={it} w={side} radius={side / 2} />
          <div className="ell" style={{ fontSize: 12, fontWeight: 600, textAlign: 'center', marginTop: 8 }}>{it.title}</div></Tap> })}</Row>
      default: return null
    }
  })()
  return <div style={{ paddingBottom: 26 }}>{head}{body}</div>
}

/** Raised off the page, or pressed into it (Soft Press). */
function soft(radius: number, pressed = false): CSSProperties {
  const base = 'color-mix(in srgb, var(--canvas) 91%, var(--text))'
  return { borderRadius: radius, background: base, boxShadow: pressed
    ? 'inset 4px 4px 5px rgba(0,0,0,.25), inset -4px -4px 5px rgba(255,255,255,.08)'
    : '6px 6px 8px rgba(0,0,0,.28), -6px -6px 8px rgba(255,255,255,.07)' }
}

function Strata({ s, i }: { s: { title: string; items: Item[] }; i: number }) {
  const mixes = [18, 14, 10, 6][i % 4]
  return <div style={{ position: 'relative', marginBottom: -24, paddingBottom: 44, borderRadius: '34px 34px 0 0', background: `color-mix(in srgb, ${TINT.strata} ${mixes + 8}%, var(--canvas))`, border: '0.6px solid color-mix(in srgb, var(--text) 14%, transparent)', boxShadow: '0 -6px 12px rgba(0,0,0,.28)' }}>
    <Title text={s.title} style={{ paddingTop: 20 }} />
    <Row gap={12}>{s.items.map((it, o) => <Tap key={it.id + o} it={it} style={{ flex: 'none', width: 124, scrollSnapAlign: 'start' }}>
      <Art src={itemArt(it)} size={124} ratio={124 / 104} radius={18} /><div className="ell" style={{ fontSize: 12, fontWeight: 600, marginTop: 7 }}>{it.title}</div></Tap>)}</Row>
  </div>
}

// ----- openings

function useNow() {
  const id = usePlayer((p) => p.queue[p.index]), playing = usePlayer((p) => p.playing), liked = usePlayer((p) => p.liked), shuffle = usePlayer((p) => p.shuffle), has = usePlayer((p) => p.queue.length > 0)
  const t = has ? trackById(id) : null
  return { t, id, playing, liked: !!t && liked.includes(id), shuffle }
}

function Opening({ k, lead, picks, month }: { k: K; lead: Item; picks: Item[]; month: Month | null }) {
  const { go } = usePhone(), tap = useTap(), now = useNow()
  const monthName = new Date().toLocaleString(undefined, { month: 'long' })
  const hour = new Date().getHours()
  const nowItem: Item | null = now.t ? { id: 'now', title: now.t.title, subtitle: now.t.artist, track: now.id, kind: 'single' } : null
  const mainPlay = () => { if (nowItem) toggle(); else playTrack(lead.track) }
  switch (k) {
    case 'monthlyPulse': return <>
      <div onClick={() => go('profile')} style={{ padding: '12px 18px 20px', fontSize: 30, fontWeight: 700, lineHeight: 1.15, color: 'var(--text2)', cursor: 'pointer' }}>
        {month && month.minutes > 0 ? <>You listened for <span style={{ color: 'var(--text)' }}>{month.minutes.toLocaleString()} minutes</span> this {monthName}.</> : <>Play something, and your {monthName} shows up here.</>}</div>
      {month && month.artists.length > 0 && <><Title text="Your top artists" /><div style={{ paddingBottom: 26 }}><RankedCards items={month.artists} /></div></>}
      {month && month.songs.length > 0 && <><Title text="Your top songs" /><div style={{ paddingBottom: 26 }}><RankedSongs items={month.songs.map((x) => ({ ...x.item, subtitle: `${x.item.subtitle} · ${x.plays}` }))} /></div></>}
    </>
    case 'soundIndex': return <div style={{ padding: '8px 18px 12px' }}>
      <div style={{ fontSize: 76, fontWeight: 900, lineHeight: 1, letterSpacing: -2, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', transform: 'scaleX(.82)', transformOrigin: 'left' }}>SOUNDS</div>
      <div style={{ width: 64, height: 2, background: 'var(--accent)', margin: '8px 0' }} />
      <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: 5, color: 'var(--text)' }}>PICKED FOR YOU</div>
      <div style={{ fontSize: 14, color: 'var(--text2)', marginTop: 8 }}>Start with one of these.</div></div>
    case 'glassConsole': {
      const head = nowItem ?? lead, eyebrow = nowItem ? 'Continue listening' : 'Start here'
      const sub = (d: string, a: string, l: string, f: () => void) => <div style={{ flex: 1, display: 'grid', justifyItems: 'center', gap: 8 }}><Key icon={a as never} label={l} size={54} onClick={f} /><span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text2)' }}>{d}</span></div>
      return <div style={{ padding: '8px 16px 26px', display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 14 }}>
        <div style={{ ...pane(40), padding: 20, display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 20 }}>
          <div onClick={nowItem ? undefined : tap(lead)} style={{ display: 'flex', alignItems: 'center', gap: 14 }}><Cover it={head} w={56} radius={14} />
            <div style={{ minWidth: 0 }}><div style={{ fontSize: 12, color: 'var(--text2)' }}>{eyebrow}</div><div className="ell" style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{nowItem ? `${head.title} · ${head.subtitle}` : head.title}</div></div></div>
          <div style={{ position: 'relative', width: 196, height: 196, margin: '0 auto', borderRadius: '50%', background: mix('var(--text)', 5), border: '1px solid color-mix(in srgb, var(--text) 14%, transparent)' }}>
            <Key icon="play" label={now.playing ? 'Pause' : 'Play'} size={90} fill="var(--text)" color={ink} onClick={mainPlay} style={{ position: 'absolute', left: 53, top: 53 }} />
            <Key icon={now.liked ? 'heart' : 'heartLine'} label="Like" size={44} fill="transparent" color={now.liked ? '#ff4d8d' : 'var(--text)'} onClick={() => now.id && toggleLike(now.id)} style={{ position: 'absolute', left: 76, top: 4 }} />
            <Key icon="next" label="Next" size={44} fill="transparent" onClick={() => next()} style={{ position: 'absolute', left: 148, top: 76 }} />
            <Key icon="shuffle" label="Shuffle" size={44} fill="transparent" color={now.shuffle ? 'var(--accent)' : 'var(--text)'} onClick={() => setShuffle(!now.shuffle)} style={{ position: 'absolute', left: 76, top: 148 }} />
            <Key icon="prev" label="Previous" size={44} fill="transparent" onClick={() => previous()} style={{ position: 'absolute', left: 4, top: 76 }} /></div>
          <div style={{ display: 'flex' }}>{sub('Library', 'library', 'Library', () => go('library'))}{sub('Explore', 'explore', 'Explore', () => go('explore'))}{sub('Search', 'search', 'Search', () => go('search'))}{sub('Radio', 'radio', 'Radio', () => go('radio'))}</div></div>
        <div style={{ display: 'flex', gap: 14 }}>{picks.slice(1, 3).map((it, o) => <Tap key={it.id + o} it={it} style={{ flex: 1, minWidth: 0, padding: 16, ...pane(30) }}>
          <Texts it={it} /><div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}><Cover it={it} w={64} radius={16} />
            <span style={{ width: 44, height: 44, borderRadius: '50%', background: mix('var(--text)', 10), display: 'grid', placeItems: 'center' }}><Icon name="play" size={16} /></span></div></Tap>)}</div></div>
    }
    case 'hello': return <div style={{ padding: '8px 18px 22px', display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Cover it={lead} w={56} radius={28} /><div style={{ flex: 1 }} /><Key icon="search" label="Search" onClick={() => go('search')} /><Key icon="heart" label="Library" onClick={() => go('library')} /></div>
      <div style={{ fontSize: 34, fontWeight: 700, color: 'var(--text)' }}>Hey there</div>
      <Pager items={picks}>{(it) => <Tap it={it} style={{ width: '100%', color: '#1E1207' }}><div style={{ display: 'flex', gap: 12, height: 190, padding: 18, boxSizing: 'border-box', borderRadius: 30, background: 'linear-gradient(to right,#FFC276,#FF8E6E)' }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}><div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.15, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{it.title}</div>
          <div className="ell" style={{ fontSize: 13, fontWeight: 500, opacity: 0.8 }}>{it.subtitle}</div><div style={{ flex: 1 }} />
          <span style={{ width: 50, height: 50, borderRadius: '50%', background: '#1E1207', color: '#fff', display: 'grid', placeItems: 'center' }}><Icon name="play" size={18} /></span></div>
        <Cover it={it} w={140} h={154} radius={22} /></div></Tap>}</Pager></div>
    case 'softPress': {
      const art = nowItem ?? lead
      return <div style={{ padding: '8px 18px 26px', display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 20, justifyItems: 'center' }}>
        <div style={{ alignSelf: 'start', fontSize: 28, fontWeight: 700, color: 'var(--text)' }}>{hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}</div>
        <div onClick={tap(lead)} style={{ padding: 16, borderRadius: 120, ...soft(120), cursor: 'pointer' }}><div style={{ padding: 14, borderRadius: 104, ...soft(104, true) }}><Cover it={art} w={180} radius={90} /></div></div>
        <div style={{ textAlign: 'center' }}><div className="ell" style={{ fontSize: 20, fontWeight: 700, color: 'var(--text)' }}>{art.title}</div><div className="ell" style={{ fontSize: 14, color: 'var(--text2)' }}>{art.subtitle}</div></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          <Key icon="shuffle" label="Shuffle" size={54} fill="transparent" color={now.shuffle ? 'var(--accent)' : 'var(--text)'} onClick={() => setShuffle(!now.shuffle)} style={soft(27)} />
          <Key icon="play" label={now.playing ? 'Pause' : 'Play'} size={72} fill="var(--accent)" color="#fff" onClick={mainPlay} />
          <Key icon={now.liked ? 'heart' : 'heartLine'} label="Like" size={54} fill="transparent" color={now.liked ? '#ff4d8d' : 'var(--text)'} onClick={() => now.id && toggleLike(now.id)} style={soft(27)} /></div></div>
    }
    case 'afterglow': return <div style={{ padding: '16px 18px 34px', display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 18, justifyItems: 'center' }}>
      <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text2)' }}>Picked for you</div>
      <button className="pbtn" onClick={tap(lead)} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 18, justifyItems: 'center', color: 'var(--text)' }}>
        <div style={{ position: 'relative', width: 240, height: 240 }}>
          <img src={itemArt(lead)} alt="" aria-hidden style={{ position: 'absolute', left: -10, top: -10, width: 260, height: 260, objectFit: 'cover', filter: 'blur(60px)', opacity: 0.8 }} />
          <Art src={itemArt(lead)} size={240} radius={22} style={{ position: 'relative', boxShadow: '0 18px 26px rgba(0,0,0,.4)' }} /></div>
        <div style={{ textAlign: 'center', maxWidth: 320 }}><div style={{ fontSize: 30, fontWeight: 700, lineHeight: 1.1 }}>{lead.title}</div><div className="ell" style={{ fontSize: 14, color: 'var(--text2)', marginTop: 4 }}>{lead.subtitle}</div></div>
        <span style={{ width: 78, height: 78, borderRadius: '50%', background: 'var(--text)', color: ink, display: 'grid', placeItems: 'center' }}><Icon name="play" size={28} /></span></button>
      <div style={{ display: 'flex', gap: 12, paddingTop: 12 }}>{picks.slice(1, 6).map((it, o) => <Tap key={it.id + o} it={it} style={{ width: 62 }}><Cover it={it} w={62} radius={12} /></Tap>)}</div></div>
    case 'offset': {
      const it = feed().slice(0, 4)
      const piece = (p: number, w: string, ratio: number) => it[p] ? <Tap it={it[p]} style={{ width: w, flex: 'none' }}><Art src={itemArt(it[p])} size="100%" ratio={ratio} radius={4} /><div style={{ marginTop: 8 }}><Texts it={it[p]} /></div></Tap> : <div style={{ width: w }} />
      return <div style={{ padding: '10px 18px 34px', display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 26 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}><div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1.4, color: 'var(--text)' }}>Listen<br /><span style={{ fontWeight: 300 }}>slowly.</span></div>
          <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text2)' }}>{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</div></div>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 18 }}>{piece(0, '62%', 1 / 1.28)}<div style={{ width: '38%', paddingTop: 78 }}>{piece(1, '100%', 1)}</div></div>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 18 }}><div style={{ width: '38%', paddingTop: 34 }}>{piece(2, '100%', 1)}</div>{piece(3, '62%', 1 / 1.1)}</div></div>
    }
    case 'daylight': return <div style={{ padding: '10px 18px 22px', display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 18 }}>
      <div><div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text2)' }}>{new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</div><div style={{ fontSize: 46, fontWeight: 300, color: 'var(--text)' }}>{partOfDay(hour)}</div></div>
      <Pager items={picks}>{(it, o) => <Tap it={it} style={{ width: '100%', ...pane(30, 10) }}><div style={{ display: 'flex', gap: 18, padding: 16 }}>
        <Cover it={it} w={136} radius={20} /><div style={{ flex: 1, minWidth: 0, height: 136, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)' }}>{o === 0 ? 'Right now' : 'Up next'}</div>
          <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.2, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', color: 'var(--text)' }}>{it.title}</div><div style={{ flex: 1 }} />
          <span style={{ width: 46, height: 46, borderRadius: '50%', background: 'var(--text)', color: ink, display: 'grid', placeItems: 'center' }}><Icon name="play" size={16} /></span></div></div></Tap>}</Pager></div>
    case 'orbit': {
      const circles = month && month.artists.length >= 3 ? month.artists.slice(0, 6) : picks.slice(0, 6), real = !!month && month.artists.length >= 3
      const spots = [[180, 176, 190], [314, 74, 104], [78, 312, 112], [294, 304, 128], [66, 80, 80], [186, 332, 70]]
      return <div style={{ padding: '10px 0 12px' }}>
        <div style={{ padding: '0 18px' }}><div style={{ fontSize: 32, fontWeight: 700, color: 'var(--text)' }}>Your orbit</div><div style={{ fontSize: 14, color: 'var(--text2)', marginTop: 4 }}>{real ? 'Bigger circle, more minutes this month.' : 'Your artists gather here as you listen.'}</div></div>
        <div style={{ position: 'relative', width: 390, height: 380, margin: '8px auto 0', maxWidth: '100%' }}>{circles.map((it, o) => { const [x, y, d] = spots[o]
          return <Tap key={it.id + o} it={it} style={{ position: 'absolute', left: x - d / 2, top: y - d / 2, width: d, height: d }}>
            <div style={{ position: 'relative', width: d, height: d, borderRadius: '50%', overflow: 'hidden', border: '1px solid rgba(255,255,255,.25)', color: '#fff' }}><Art src={itemArt(it)} size={d} radius={0} />
              <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.38)', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 6 }}>
                <div><div style={{ fontSize: d > 90 ? 15 : 11, fontWeight: 700, lineHeight: 1.15, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{it.title}</div>{d > 100 && real && <div style={{ fontSize: 11 }}>{it.subtitle}</div>}</div></div></div></Tap> })}</div></div>
    }
    case 'strata': return <div style={{ padding: '16px 18px' }}><div style={{ fontSize: 30, fontWeight: 700, color: 'var(--text)' }}>Layers of now</div><div style={{ fontSize: 14, color: 'var(--text2)', marginTop: 4 }}>Every shelf a sheet, one over the next.</div></div>
  }
}

function make(k: K) {
  return function ConceptHome() {
    const month = useMonth()
    const all = shelves(), first = all[0] ?? { title: '', items: [] as Item[] }
    const lead = first.items[0] ?? feed()[0]
    if (!lead) return null
    const picks = first.items.slice(0, 5)
    // What the opening already showed of the first shelf.
    const shown = k === 'glassConsole' ? 3 : k === 'hello' || k === 'daylight' ? picks.length : k === 'softPress' ? 1 : k === 'afterglow' ? 6 : k === 'offset' ? 4 : 0
    const rest = [{ ...first, items: first.items.slice(shown) }, ...all.slice(1)].filter((s) => s.items.length && (k !== 'strata' || true))
    const sheets = k === 'strata' ? all : rest
    return <div style={{ position: 'relative', isolation: 'isolate', paddingTop: 6 }}>
      <Glow k={k} />
      <Opening k={k} lead={lead} picks={picks} month={month} />
      {sheets.map((s, i) => k === 'strata' ? <Strata key={s.title + i} s={s} i={i} /> : <Shelf key={s.title + i} k={k} s={s} />)}
    </div>
  }
}

export const CONCEPT_LAYOUTS: Record<K, () => ReactNode> = {
  monthlyPulse: make('monthlyPulse'), soundIndex: make('soundIndex'), glassConsole: make('glassConsole'), hello: make('hello'), softPress: make('softPress'),
  afterglow: make('afterglow'), offset: make('offset'), daylight: make('daylight'), orbit: make('orbit'), strata: make('strata'),
}
