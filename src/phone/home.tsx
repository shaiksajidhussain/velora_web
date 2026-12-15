// The Home layouts (the twenty here, and the fourteen newer ones in homeMore.tsx) (HomeLayouts.swift, HomeLayoutsObjects.swift). Each draws the same feed in
// its own structure: artwork sizes, hierarchy, type, section arrangement and density.
import { type CSSProperties, type ReactNode, useRef, useState } from 'react'
import { usePhone } from './context'
import { Art, Row, ScreenTitle } from './parts'
import { Icon } from './Icon'
import { itemArt } from '../demo/artwork'
import { HOME_FEED, trackById, type Item, type Section } from '../demo/content'
import { playTrack } from '../engine/player'
import type { HomeStyle } from '../engine/definitions'
import { MORE_LAYOUTS } from './homeMore'
import { CONCEPT_LAYOUTS } from './homeConcept'

export const S = Object.fromEntries(HOME_FEED.map((s) => [s.id, s])) as Record<string, Section>

export function useTap() {
  const { still } = usePhone()
  return (it: Item) => (still ? undefined : () => playTrack(it.track))
}

export const T: Record<string, CSSProperties> = {
  title: { fontSize: 14, fontWeight: 600, color: 'var(--text)', marginTop: 7 },
  sub: { fontSize: 12, color: 'var(--text2)', marginTop: 2 },
}

function Caption({ it, center }: { it: Item; center?: boolean }) {
  return <div style={{ textAlign: center ? 'center' : undefined, minWidth: 0 }}>
    <div className="ell" style={T.title}>{it.title}</div>
    <div className="ell" style={T.sub}>{it.subtitle}</div>
  </div>
}

export function Card({ it, w, radius = 12, ratio = 1, round, center, art }: { it: Item; w: number; radius?: number; ratio?: number; round?: boolean; center?: boolean; art?: CSSProperties }) {
  const tap = useTap()
  return <button className="pbtn card" onClick={tap(it)} style={{ width: w, flex: 'none', display: 'block', textAlign: 'left', scrollSnapAlign: 'start' }}>
    <Art src={itemArt(it)} radius={radius} ratio={ratio} round={round} style={art} />
    <Caption it={it} center={center} />
  </button>
}

export function Head({ s, eyebrow = true, more, serif, style }: { s: Section; eyebrow?: boolean; more?: string; serif?: boolean; style?: CSSProperties }) {
  return <div style={{ padding: '22px 18px 10px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', ...style }}>
    <div>
      {eyebrow && s.eyebrow && <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.3, textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 3 }}>{s.eyebrow}</div>}
      <div style={{ fontSize: serif ? 24 : 21, fontWeight: serif ? 500 : 700, letterSpacing: -0.3, color: 'var(--text)', fontFamily: serif ? 'var(--serif)' : undefined }}>{s.title}</div>
    </div>
    {more && <span style={{ fontSize: 12, color: 'var(--text2)' }}>{more}</span>}
  </div>
}

export const Listen = ({ serif }: { serif?: boolean }) => <ScreenTitle title="Listen Now" sub="Feel every sound." serif={serif} />

// MARK: The ten designed layouts

function Signature() {
  const tap = useTap()
  const lead = S.albums.items[0]
  return <>
    <Listen />
    <div style={{ position: 'absolute', top: -60, left: -40, right: -40, height: 380, background: 'radial-gradient(60% 60% at 30% 20%, color-mix(in srgb, var(--accent) 30%, transparent), transparent 70%)', pointerEvents: 'none', zIndex: -1 }} />
    <Head s={{ ...S.albums, eyebrow: 'Now spinning', title: 'Albums & singles' }} />
    <button className="pbtn" onClick={tap(lead)} style={{ display: 'block', padding: '0 18px', textAlign: 'left', width: '100%' }}>
      <div style={{ position: 'relative', width: 250, height: 250 }}>
        <Disc size={236} style={{ position: 'absolute', left: 70, top: 7 }} />
        <Art src={itemArt(lead)} size={250} radius={0} style={{ position: 'relative', borderRadius: '125px 125px 8px 8px', boxShadow: '0 18px 40px rgba(0,0,0,.4)' }} />
      </div>
      <div style={{ ...T.title, fontSize: 17, marginTop: 12 }}>{lead.title}</div>
      <div style={T.sub}>{lead.subtitle}</div>
    </button>
    {(['picks', 'madeForYou', 'artists', 'yourStation', 'recent', 'daily', 'discovery'] as const).map((k) => (
      <div key={k}>
        <Head s={S[k]} />
        <Row>{S[k].items.map((it) => <Card key={it.id} it={it} w={k === 'artists' ? 110 : 150} round={k === 'artists'} center={k === 'artists'}
          art={k === 'artists' ? undefined : { borderRadius: '75px 75px 10px 10px' }} />)}</Row>
      </div>
    ))}
  </>
}

function NativeElegance() {
  const tap = useTap()
  return <>
    <Listen />
    {(['picks', 'recent', 'madeForYou', 'albums', 'artists', 'daily'] as const).map((k) => (
      <div key={k}>
        <Head s={S[k]} eyebrow={false} more="See All" />
        <Row>{S[k].items.map((it) => <Card key={it.id} it={it} w={k === 'picks' ? 220 : 140} ratio={k === 'picks' ? 1.25 : 1} radius={k === 'artists' ? 99 : 10} round={k === 'artists'} />)}</Row>
      </div>
    ))}
    <Head s={{ ...S.discovery, title: 'Stations' }} eyebrow={false} />
    <div style={{ margin: '0 18px', borderRadius: 14, background: 'var(--card)', overflow: 'hidden' }}>
      {[...S.discovery.items, ...S.yourStation.items].map((it, i) => (
        <button key={it.id} className="pbtn" onClick={tap(it)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 12px', width: '100%', textAlign: 'left',
          borderTop: i ? '1px solid var(--hairline)' : 'none' }}>
          <Art src={itemArt(it)} size={44} radius={8} />
          <div style={{ flex: 1, minWidth: 0 }}><div className="ell" style={{ ...T.title, marginTop: 0 }}>{it.title}</div><div className="ell" style={T.sub}>{it.subtitle}</div></div>
          <Icon name="chevronRight" size={16} color="var(--text3)" />
        </button>
      ))}
    </div>
  </>
}

function Cinematic() {
  const tap = useTap()
  const hero = S.picks.items[0]
  return <>
    <button className="pbtn" onClick={tap(hero)} style={{ position: 'relative', display: 'block', width: '100%', height: 430, marginTop: -110, textAlign: 'left' }}>
      <Art src={itemArt(hero)} radius={0} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', aspectRatio: 'auto' }} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,.35) 0%, transparent 35%, var(--canvas) 100%)' }} />
      <div style={{ position: 'absolute', left: 18, right: 18, bottom: 18 }}>
        <div style={{ fontSize: 11, letterSpacing: 3, fontWeight: 700, color: 'var(--accent)' }}>NEW RELEASE</div>
        <div style={{ fontSize: 40, fontWeight: 800, letterSpacing: -1, color: 'var(--text)', lineHeight: 1, marginTop: 6, textTransform: 'uppercase' }}>{hero.title}</div>
        <div style={{ ...T.sub, fontSize: 13 }}>{hero.subtitle}</div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 12, padding: '9px 16px', borderRadius: 99, background: 'var(--text)', color: 'var(--canvas)', fontWeight: 700, fontSize: 13 }}><Icon name="play" size={14} /> Play</span>
      </div>
    </button>
    {(['madeForYou', 'recent', 'discovery', 'albums', 'yourStation', 'daily'] as const).map((k) => (
      <div key={k}>
        <Head s={S[k]} eyebrow={false} style={{ paddingTop: 18 }} />
        <Row>{S[k].items.map((it) => <Card key={it.id} it={it} w={250} ratio={16 / 9} radius={8} />)}</Row>
      </div>
    ))}
    <Head s={S.artists} eyebrow={false} />
    <Row>{S.artists.items.map((it) => <Card key={it.id} it={it} w={96} round center />)}</Row>
  </>
}

function MosaicFlow() {
  const tap = useTap()
  const tiles = [...S.picks.items, ...S.madeForYou.items, ...S.albums.items, ...S.daily.items]
  const spans = [[2, 2], [1, 1], [1, 1], [1, 2], [2, 1], [1, 1], [1, 1], [2, 2], [1, 1], [1, 1], [3, 1], [1, 1], [2, 1], [1, 1], [2, 2], [1, 1], [1, 1], [1, 1], [1, 1], [1, 1]]
  return <>
    <Listen />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridAutoRows: 130, gap: 3, gridAutoFlow: 'dense', marginTop: 8 }}>
      {tiles.map((it, i) => {
        const [c, r] = spans[i % spans.length]
        return <button key={it.id + i} className="pbtn" onClick={tap(it)} style={{ gridColumn: `span ${c}`, gridRow: `span ${r}`, position: 'relative', overflow: 'hidden' }}>
          <img src={itemArt(it)} alt="" loading="lazy" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          {c * r >= 2 && <div style={{ position: 'absolute', inset: 'auto 0 0 0', padding: '28px 10px 8px', background: 'linear-gradient(transparent, rgba(0,0,0,.7))', color: '#fff', textAlign: 'left' }}>
            <div className="ell" style={{ fontWeight: 700, fontSize: 14 }}>{it.title}</div><div className="ell" style={{ fontSize: 11, opacity: 0.75 }}>{it.subtitle}</div></div>}
        </button>
      })}
    </div>
    <Head s={S.artists} eyebrow={false} />
    <Row gap={3} pad={0}>{S.artists.items.map((it) => <Card key={it.id} it={it} w={130} radius={0} center />)}</Row>
  </>
}

function EditorialStudio() {
  const tap = useTap()
  const lead = S.picks.items[0]
  const rule = { borderTop: '1px solid var(--hairline)' }
  const list = (s: Section, n = 5) => <div style={{ padding: '0 18px' }}>
    <div style={{ ...rule, borderTopWidth: 2, borderColor: 'var(--text)', paddingTop: 8, marginTop: 22, fontSize: 11, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--text)' }}>{s.title}</div>
    {s.items.slice(0, n).map((it, i) => (
      <button key={it.id} className="pbtn" onClick={tap(it)} style={{ display: 'flex', gap: 14, alignItems: 'center', width: '100%', textAlign: 'left', padding: '11px 0', ...(i ? rule : {}) }}>
        <span style={{ fontFamily: 'var(--serif)', fontSize: 26, width: 24, color: 'var(--text3)' }}>{i + 1}</span>
        <div style={{ flex: 1, minWidth: 0 }}><div className="ell" style={{ fontFamily: 'var(--serif)', fontSize: 18, color: 'var(--text)' }}>{it.title}</div><div className="ell" style={T.sub}>{it.subtitle}</div></div>
        <Art src={itemArt(it)} size={46} radius={2} round={it.kind === 'artist'} />
      </button>
    ))}
  </div>
  return <>
    <div style={{ padding: '10px 18px 0', display: 'flex', justifyContent: 'space-between', fontSize: 11, letterSpacing: 1.4, color: 'var(--text2)', textTransform: 'uppercase', fontWeight: 600 }}>
      <span>Thursday, 4 December</span><span>No. 338</span>
    </div>
    <div style={{ padding: '4px 18px 10px', borderBottom: '1px solid var(--text)', margin: '0 18px', paddingLeft: 0, paddingRight: 0 }}>
      <div style={{ fontFamily: 'var(--serif)', fontSize: 40, letterSpacing: -1, color: 'var(--text)', lineHeight: 1.05 }}>Listen Now</div>
    </div>
    <button className="pbtn" onClick={tap(lead)} style={{ display: 'block', textAlign: 'left', padding: '16px 18px 0' }}>
      <Art src={itemArt(lead)} ratio={4 / 3} radius={2} />
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.4, color: 'var(--accent)', marginTop: 12, textTransform: 'uppercase' }}>Lead story · {lead.label}</div>
      <div style={{ fontFamily: 'var(--serif)', fontSize: 30, lineHeight: 1.08, color: 'var(--text)', marginTop: 4 }}>Mira Solén turns the lights down on “{lead.title}”</div>
      <div style={{ ...T.sub, fontSize: 13, lineHeight: 1.45, marginTop: 6 }}>Ten songs recorded after dark, and the album she says she waited a decade to make.</div>
    </button>
    {list(S.recent)}{list(S.madeForYou)}{list(S.albums)}{list(S.artists)}{list(S.daily)}
  </>
}

function CoverStories() {
  const tap = useTap()
  return <>
    <Listen />
    {(['picks', 'albums', 'madeForYou', 'recent', 'daily'] as const).map((k) => (
      <div key={k}>
        <Head s={S[k]} more={`${S[k].items.length} stories`} />
        <Row gap={14}>{S[k].items.map((it) => (
          <button key={it.id} className="pbtn" onClick={tap(it)} style={{ position: 'relative', width: 300, height: 400, flex: 'none', borderRadius: 22, overflow: 'hidden', scrollSnapAlign: 'center', textAlign: 'left' }}>
            <img src={itemArt(it)} alt="" loading="lazy" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(transparent 50%, rgba(0,0,0,.75))' }} />
            <div style={{ position: 'absolute', left: 16, right: 16, bottom: 16, color: '#fff' }}>
              <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.5 }}>{it.title}</div><div style={{ fontSize: 13, opacity: 0.8 }}>{it.subtitle}</div>
            </div>
          </button>
        ))}</Row>
      </div>
    ))}
  </>
}

function CompactDaily() {
  const tap = useTap()
  const short = [...S.picks.items, ...S.madeForYou.items.slice(0, 4)]
  const rows = (s: Section) => <>
    <Head s={s} eyebrow={false} style={{ paddingTop: 16, paddingBottom: 4 }} />
    {s.items.slice(0, 4).map((it) => (
      <button key={it.id} className="pbtn" onClick={tap(it)} style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '6px 18px', textAlign: 'left' }}>
        <Art src={itemArt(it)} size={46} radius={it.kind === 'artist' ? 99 : 6} />
        <div style={{ flex: 1, minWidth: 0 }}><div className="ell" style={{ ...T.title, marginTop: 0 }}>{it.title}</div><div className="ell" style={T.sub}>{it.subtitle}</div></div>
        <Icon name="more" size={18} color="var(--text3)" />
      </button>
    ))}
  </>
  return <>
    <ScreenTitle title="Today" sub="Thursday · 8 shortcuts" />
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, padding: '8px 18px 0' }}>
      {short.map((it) => (
        <button key={it.id} className="pbtn" onClick={tap(it)} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--card)', borderRadius: 8, overflow: 'hidden', textAlign: 'left', height: 52 }}>
          <Art src={itemArt(it)} size={52} radius={0} />
          <span className="ell" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text)', paddingRight: 6 }}>{it.title}</span>
        </button>
      ))}
    </div>
    {rows(S.recent)}{rows(S.yourStation)}{rows(S.daily)}{rows(S.albums)}{rows(S.discovery)}{rows(S.artists)}
  </>
}

function ModularBento() {
  const tap = useTap()
  const tile = (it: Item, col: string, row: string, big?: boolean, key?: string) => (
    <button key={key ?? it.id} className="pbtn" onClick={tap(it)} style={{ gridColumn: col, gridRow: row, position: 'relative', borderRadius: 20, overflow: 'hidden', background: 'var(--card)', textAlign: 'left' }}>
      <img src={itemArt(it)} alt="" loading="lazy" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(transparent 45%, rgba(0,0,0,.7))' }} />
      <div style={{ position: 'absolute', left: 12, right: 12, bottom: 10, color: '#fff' }}>
        <div className="ell" style={{ fontWeight: 700, fontSize: big ? 20 : 13 }}>{it.title}</div>
        {big && <div className="ell" style={{ fontSize: 12, opacity: 0.8 }}>{it.subtitle}</div>}
      </div>
    </button>
  )
  const grid = (items: Item[], pattern: [string, string, boolean?][], key: string) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gridAutoRows: 82, gap: 10, padding: '0 18px' }}>
      {items.slice(0, pattern.length).map((it, i) => tile(it, pattern[i][0], pattern[i][1], pattern[i][2], key + i))}
    </div>
  )
  return <>
    <Listen />
    <Head s={S.picks} />
    {grid([...S.picks.items, S.discovery.items[0], S.yourStation.items[0]], [['span 4', 'span 3', true], ['span 2', 'span 2'], ['span 2', 'span 2'], ['span 2', 'span 1'], ['span 2', 'span 1'], ['span 4', 'span 1']], 'p')}
    <Head s={S.madeForYou} />
    {grid(S.madeForYou.items, [['span 2', 'span 3', true], ['span 2', 'span 2'], ['span 2', 'span 1'], ['span 1', 'span 1'], ['span 3', 'span 1']], 'm')}
    <Head s={S.albums} />
    {grid(S.albums.items, [['span 3', 'span 2', true], ['span 1', 'span 2'], ['span 2', 'span 2'], ['span 2', 'span 2'], ['span 4', 'span 1'], ['span 4', 'span 1']], 'a')}
    <Head s={S.artists} />
    <Row>{S.artists.items.map((it) => <Card key={it.id} it={it} w={92} round center />)}</Row>
  </>
}

function ArtistFirst() {
  const tap = useTap()
  const [lead, ...rest] = S.artists.items
  return <>
    <Listen />
    <Head s={{ ...S.artists, title: 'Your Artists' }} />
    <Row gap={16}>{S.artists.items.map((it) => <Card key={it.id} it={it} w={112} round center />)}</Row>
    <button className="pbtn" onClick={tap(lead)} style={{ display: 'flex', margin: '22px 18px 0', borderRadius: 24, overflow: 'hidden', background: 'var(--card)', textAlign: 'left', alignItems: 'stretch', width: 'calc(100% - 36px)' }}>
      <Art src={itemArt(lead)} size={150} radius={0} />
      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: 0 }}>
        <div style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700, letterSpacing: 1.2 }}>ARTIST SPOTLIGHT</div>
        <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)', marginTop: 2 }}>{lead.title}</div>
        <div style={T.sub}>New album, tour notes and a radio built around her.</div>
      </div>
    </button>
    <Head s={S.yourStation} />
    <Row>{S.yourStation.items.map((it, i) => (
      <button key={it.id} className="pbtn" onClick={tap(it)} style={{ width: 200, flex: 'none', borderRadius: 18, padding: 14, background: 'var(--card)', textAlign: 'left' }}>
        <div style={{ display: 'flex' }}>{rest.slice(i, i + 3).map((a, j) => <Art key={a.id} src={itemArt(a)} size={46} round style={{ marginLeft: j ? -12 : 0, border: '2px solid var(--card)' }} />)}</div>
        <div className="ell" style={{ ...T.title, marginTop: 10 }}>{it.title}</div><div className="ell" style={T.sub}>{it.subtitle}</div>
      </button>
    ))}</Row>
    {(['picks', 'recent', 'daily'] as const).map((k) => <div key={k}><Head s={S[k]} /><Row>{S[k].items.map((it) => <Card key={it.id} it={it} w={140} radius={14} />)}</Row></div>)}
  </>
}

function Coverflow() {
  const tap = useTap()
  const stage = S.albums.items
  const [mid, setMid] = useState(Math.min(2, stage.length - 1))
  const drag = useRef({ x: 0, from: 0, on: false, moved: false })
  const clamp = (n: number) => Math.max(0, Math.min(stage.length - 1, n))
  // Swipe or drag sideways to flip through the covers (one cover per ~60px); a tap on a side cover brings it to the middle, a tap on the middle one plays it.
  const onDown = (e: React.PointerEvent) => { drag.current = { x: e.clientX, from: mid, on: true, moved: false } }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d.on) return
    const dx = e.clientX - d.x; if (Math.abs(dx) > 6) d.moved = true
    if (d.moved) setMid(clamp(d.from - Math.round(dx / 60)))
  }
  const onUp = () => { drag.current.on = false }
  const cur = stage[mid] ?? stage[0]
  return <>
    <Listen />
    <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={onUp}
      onWheel={(e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 8) setMid((m) => clamp(m + Math.sign(e.deltaX))) }}
      style={{ height: 260, position: 'relative', perspective: 700, marginTop: 14, touchAction: 'pan-y', userSelect: 'none', cursor: 'grab' }}>
      {stage.map((it, i) => {
        const d = i - mid
        return <button key={it.id} className="pbtn" onClick={() => { if (drag.current.moved) return; if (d === 0) tap(it)?.(); else setMid(i) }}
          style={{ position: 'absolute', left: '50%', top: 10, width: 200, height: 200, marginLeft: -100,
            transform: d === 0 ? 'translateZ(40px)' : `translateX(${d * 92 + Math.sign(d) * 40}px) rotateY(${-Math.sign(d) * 55}deg) scale(.86)`, zIndex: 10 - Math.abs(d), transition: 'transform .4s',
            opacity: Math.abs(d) > 3 ? 0 : 1, pointerEvents: Math.abs(d) > 3 ? 'none' : 'auto' }}>
          <Art src={itemArt(it)} radius={6} style={{ boxShadow: '0 20px 40px rgba(0,0,0,.45)', WebkitBoxReflect: 'below 2px linear-gradient(transparent 70%, rgba(255,255,255,.25))' } as CSSProperties} />
        </button>
      })}
    </div>
    <div style={{ textAlign: 'center', marginTop: 4 }}><div style={{ ...T.title, fontSize: 17 }}>{cur.title}</div><div style={T.sub}>{cur.subtitle}</div></div>
    {(['picks', 'recent', 'madeForYou', 'daily', 'artists'] as const).map((k) => <div key={k}><Head s={S[k]} eyebrow={false} style={{ paddingTop: 16 }} />
      <Row gap={10}>{S[k].items.map((it) => <Card key={it.id} it={it} w={k === 'artists' ? 80 : 112} radius={8} round={k === 'artists'} center={k === 'artists'} />)}</Row></div>)}
  </>
}

// MARK: The ten object layouts

export function Disc({ size, style }: { size: number; style?: CSSProperties }) {
  return <div aria-hidden style={{ width: size, height: size, borderRadius: '50%', flex: 'none', ...style,
    background: `radial-gradient(circle, var(--accent) 0 9%, #111 9.5% 10.5%, transparent 11%), repeating-radial-gradient(circle, #151515 0 2px, #0b0b0b 2px 4px)`,
    boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,.18), 0 8px 24px rgba(0,0,0,.4)' }} />
}

function GalleryWall() {
  const tap = useTap()
  const sizes = [[180, 1], [130, 1.25], [150, 0.8], [120, 1], [170, 1.2], [140, 1]]
  return <>
    <Listen serif />
    {(['picks', 'albums', 'madeForYou', 'recent'] as const).map((k) => <div key={k}>
      <Head s={S[k]} eyebrow={false} serif />
      <Row gap={22} style={{ alignItems: 'center', paddingBottom: 10 }}>{S[k].items.map((it, i) => {
        const [w, ratio] = sizes[i % sizes.length]
        return <button key={it.id} className="pbtn" onClick={tap(it)} style={{ flex: 'none', width: w, textAlign: 'center' }}>
          <div style={{ padding: 10, background: '#2a2119', borderRadius: 2, boxShadow: '0 14px 26px rgba(0,0,0,.4), inset 0 0 0 2px #4a3a2a' }}>
            <div style={{ padding: 10, background: '#f4efe6' }}><Art src={itemArt(it)} radius={0} ratio={1 / ratio} /></div>
          </div>
          <div style={{ display: 'inline-block', marginTop: 12, padding: '4px 8px', background: 'var(--card)', border: '1px solid var(--hairline)', maxWidth: '100%' }}>
            <div className="ell" style={{ fontFamily: 'var(--serif)', fontSize: 12, color: 'var(--text)' }}>{it.title}</div>
            <div className="ell" style={{ fontSize: 9.5, color: 'var(--text2)' }}>{trackById(it.track).artist}, {trackById(it.track).year}</div>
          </div>
        </button>
      })}</Row>
    </div>)}
  </>
}

function RecordCrate() {
  const tap = useTap()
  return <>
    <Listen />
    {(['albums', 'recent', 'madeForYou', 'picks'] as const).map((k, si) => <div key={k}>
      <Head s={S[k]} />
      <Row gap={0} style={{ paddingRight: 120 }}>{S[k].items.map((it, i) => (
        <button key={it.id} className="pbtn" onClick={tap(it)} style={{ flex: 'none', width: si === 0 && i === 0 ? 230 : 150, position: 'relative', marginRight: si === 0 && i === 0 ? 70 : 40, textAlign: 'left', zIndex: 20 - i }}>
          <div style={{ position: 'relative' }}>
            <Disc size={(si === 0 && i === 0 ? 230 : 150) * 0.94} style={{ position: 'absolute', top: '3%', left: '45%' }} />
            <Art src={itemArt(it)} radius={3} style={{ position: 'relative', boxShadow: '6px 8px 18px rgba(0,0,0,.45)' }} />
          </div>
          <Caption it={it} />
        </button>
      ))}</Row>
    </div>)}
  </>
}

function CardDeck() {
  const tap = useTap()
  return <>
    <Listen />
    {(['picks', 'albums', 'madeForYou', 'daily'] as const).map((k) => {
      const [top, ...rest] = S[k].items
      return <div key={k}>
        <Head s={S[k]} more={`${S[k].items.length} cards`} />
        <div style={{ position: 'relative', height: 340, margin: '0 18px' }}>
          {rest.slice(0, 3).reverse().map((it, i, arr) => {
            const depth = arr.length - i
            return <div key={it.id} style={{ position: 'absolute', inset: 0, transform: `translate(${depth * 12}px, ${-depth * 4}px) scale(${1 - depth * 0.05})`, transformOrigin: 'right center',
              borderRadius: 24, overflow: 'hidden', background: 'var(--card)', border: '1px solid var(--hairline)', opacity: 1 - depth * 0.15 }}>
              <img src={itemArt(it)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.55 }} />
            </div>
          })}
          <button className="pbtn" onClick={tap(top)} style={{ position: 'absolute', inset: '0 40px 0 0', borderRadius: 24, overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,.4)', textAlign: 'left' }}>
            <img src={itemArt(top)} alt="" loading="lazy" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(transparent 55%, rgba(0,0,0,.75))' }} />
            <div style={{ position: 'absolute', left: 16, bottom: 16, right: 16, color: '#fff' }}><div style={{ fontSize: 24, fontWeight: 800 }}>{top.title}</div><div style={{ fontSize: 12.5, opacity: 0.8 }}>{top.subtitle}</div></div>
          </button>
        </div>
      </div>
    })}
  </>
}

function PolaroidWall() {
  const tap = useTap()
  const tilt = [-3, 2.5, -1.5, 3, -2.5, 1.5]
  return <>
    <Listen />
    {(['picks', 'recent', 'madeForYou', 'albums'] as const).map((k) => <div key={k}>
      <Head s={S[k]} />
      <Row gap={18} style={{ padding: '10px 18px 14px' }}>{S[k].items.map((it, i) => (
        <button key={it.id} className="pbtn" onClick={tap(it)} style={{ flex: 'none', width: 150, transform: `rotate(${tilt[i % 6]}deg)`, position: 'relative' }}>
          <div style={{ position: 'absolute', top: -7, left: '50%', marginLeft: -7, width: 14, height: 14, borderRadius: 99, background: 'radial-gradient(circle at 35% 35%, #ff8a7a, #b3261e)', zIndex: 2, boxShadow: '0 2px 3px rgba(0,0,0,.4)' }} />
          <div style={{ background: '#fbfaf6', padding: '9px 9px 0', boxShadow: '0 10px 22px rgba(0,0,0,.35)' }}>
            <Art src={itemArt(it)} radius={0} />
            <div className="ell" style={{ fontFamily: '"Noteworthy", "Bradley Hand", "Segoe Print", cursive', fontSize: 16, color: '#2a2a2a', padding: '8px 2px 10px', textAlign: 'center' }}>{it.title}</div>
          </div>
        </button>
      ))}</Row>
    </div>)}
  </>
}

function RadioDial() {
  const tap = useTap()
  const presets = [...S.discovery.items, ...S.yourStation.items, ...S.daily.items]
  const lead = S.yourStation.items[0]
  return <>
    <Listen />
    <div style={{ margin: '14px 18px 0', borderRadius: 18, padding: '14px 14px 18px', background: 'var(--card)', border: '1px solid var(--hairline)' }}>
      <div style={{ position: 'relative', height: 46 }}>
        <div style={{ position: 'absolute', inset: '0 0 auto 0', display: 'flex', justifyContent: 'space-between' }}>
          {Array.from({ length: 41 }, (_, i) => <div key={i} style={{ width: 1.5, height: i % 5 ? 10 : 18, background: 'var(--text3)' }} />)}
        </div>
        <div style={{ position: 'absolute', top: 24, left: 0, right: 0, display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text2)', fontVariantNumeric: 'tabular-nums' }}>
          {['88', '92', '96', '100', '104', '108'].map((f) => <span key={f}>{f}</span>)}
        </div>
        <div style={{ position: 'absolute', top: -4, bottom: -4, left: '58%', width: 2.5, background: 'var(--accent)', borderRadius: 2, boxShadow: '0 0 10px var(--accent)' }} />
      </div>
      <button className="pbtn" onClick={tap(lead)} style={{ display: 'flex', gap: 14, alignItems: 'center', marginTop: 12, textAlign: 'left', width: '100%' }}>
        <Art src={itemArt(lead)} size={150} radius={10} />
        <div><div style={{ fontSize: 30, fontWeight: 300, fontVariantNumeric: 'tabular-nums', color: 'var(--accent)' }}>101.4</div>
          <div style={{ ...T.title, fontSize: 17 }}>{lead.title}</div><div style={T.sub}>{lead.subtitle}</div></div>
      </button>
    </div>
    <Head s={{ id: 'presets', title: 'Presets', eyebrow: 'Tuned for you', items: [] }} />
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: '0 18px' }}>
      {presets.map((it, i) => (
        <button key={it.id} className="pbtn" onClick={tap(it)} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: 8, borderRadius: 12, background: 'var(--card)', textAlign: 'left' }}>
          <span style={{ fontSize: 20, fontWeight: 700, color: 'var(--accent)', width: 22, textAlign: 'center' }}>{i + 1}</span>
          <Art src={itemArt(it)} size={40} radius={6} /><span className="ell" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text)' }}>{it.title}</span>
        </button>
      ))}
    </div>
    <Head s={S.albums} /><Row>{S.albums.items.map((it) => <Card key={it.id} it={it} w={120} radius={8} />)}</Row>
  </>
}

function Timeline() {
  const tap = useTap()
  const stops: [string, Section][] = [['Now', S.picks], ['This morning', S.recent], ['Yesterday', S.madeForYou], ['This week', S.albums], ['Earlier', S.daily]]
  return <>
    <Listen />
    <div style={{ position: 'relative', padding: '10px 18px 0 46px' }}>
      <div style={{ position: 'absolute', left: 26, top: 18, bottom: 0, width: 2, background: 'linear-gradient(var(--accent), var(--hairline))' }} />
      {stops.map(([when, s], si) => <div key={s.id} style={{ position: 'relative', paddingBottom: 18 }}>
        <div style={{ position: 'absolute', left: -26, top: 4, width: 14, height: 14, borderRadius: 99, background: si === 0 ? 'var(--accent)' : 'var(--canvas)', border: '2px solid var(--accent)' }} />
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.2, color: 'var(--accent)', textTransform: 'uppercase' }}>{when}</div>
        <div style={{ fontSize: 19, fontWeight: 700, color: 'var(--text)', margin: '2px 0 10px' }}>{s.title}</div>
        <div className="hscroll" style={{ display: 'flex', gap: 10, overflowX: 'auto' }}>
          {s.items.map((it, i) => <button key={it.id} className="pbtn" onClick={tap(it)} style={{ flex: 'none', width: si === 0 && i === 0 ? 160 : 108, textAlign: 'left' }}>
            <Art src={itemArt(it)} radius={10} /><Caption it={it} /></button>)}
        </div>
      </div>)}
    </div>
  </>
}

function Cassette({ it, w = 230 }: { it: Item; w?: number }) {
  const tap = useTap()
  const tr = trackById(it.track)
  const k = w / 230
  return <button className="pbtn" onClick={tap(it)} style={{ flex: 'none', width: w, height: 146 * k, borderRadius: 10 * k, padding: 10 * k, position: 'relative', textAlign: 'left',
    background: 'linear-gradient(180deg, #2b2b30, #18181b)', boxShadow: '0 10px 22px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.12)' }}>
    <div style={{ display: 'flex', gap: 8 * k, background: tr.palette.wash, borderRadius: 5 * k, padding: 6 * k, height: 82 * k }}>
      <Art src={itemArt(it)} size={70 * k} radius={3} />
      <div style={{ minWidth: 0, color: tr.palette.bg, flex: 1 }}>
        <div style={{ fontSize: 9 * k, fontWeight: 800, letterSpacing: 1 }}>SIDE A</div>
        <div className="ell" style={{ fontFamily: '"Noteworthy", "Bradley Hand", cursive', fontSize: 15 * k, fontWeight: 700 }}>{it.title}</div>
        <div style={{ borderTop: `1px solid ${tr.palette.bg}55`, marginTop: 4 * k, paddingTop: 2 * k, fontSize: 9 * k }} className="ell">{tr.artist}</div>
      </div>
    </div>
    <div style={{ margin: `${8 * k}px auto 0`, width: 120 * k, height: 34 * k, borderRadius: 18 * k, background: '#0b0b0d', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: `0 ${8 * k}px`, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.1)' }}>
      {[0, 1].map((i) => <div key={i} style={{ width: 22 * k, height: 22 * k, borderRadius: 99, background: 'repeating-conic-gradient(#ddd 0 20deg, #555 20deg 60deg)', boxShadow: `0 0 0 ${3 * k}px #3a2a20` }} />)}
    </div>
  </button>
}

function Mixtape() {
  const tap = useTap()
  return <>
    <Listen />
    {(['picks', 'madeForYou', 'albums', 'recent'] as const).map((k) => <div key={k}>
      <Head s={S[k]} />
      <Row gap={14} style={{ paddingBottom: 8 }}>{S[k].items.map((it) => <Cassette key={it.id} it={it} w={k === 'picks' ? 260 : 210} />)}</Row>
    </div>)}
    <Head s={{ ...S.daily, title: 'Side B' }} />
    {S.daily.items.map((it, i) => <button key={it.id} className="pbtn" onClick={tap(it)} style={{ display: 'flex', gap: 12, padding: '6px 18px', width: '100%', alignItems: 'center', textAlign: 'left' }}>
      <span style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12, color: 'var(--text3)' }}>B{i + 1}</span>
      <Art src={itemArt(it)} size={40} radius={4} /><Caption it={it} /></button>)}
  </>
}

function FilmStrip() {
  const tap = useTap()
  const holes = (n: number) => <div style={{ display: 'flex', justifyContent: 'space-around', padding: '5px 4px' }}>{Array.from({ length: n }, (_, i) => <div key={i} style={{ width: 10, height: 7, borderRadius: 2, background: 'var(--canvas)' }} />)}</div>
  return <>
    <Listen />
    {(['picks', 'albums', 'recent', 'madeForYou'] as const).map((k, si) => <div key={k}>
      <Head s={S[k]} />
      <Row gap={0} pad={0}>
        <div style={{ display: 'flex', background: '#111', margin: '0 18px', borderRadius: 4, padding: '0 4px' }}>
          {S[k].items.map((it, i) => <button key={it.id} className="pbtn" onClick={tap(it)} style={{ flex: 'none', width: 150, padding: '0 4px' }}>
            {holes(7)}
            <Art src={itemArt(it)} radius={2} ratio={1.15} />
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 9, fontFamily: 'ui-monospace, Menlo, monospace', color: '#e0a64a', padding: '3px 2px 0' }}><span style={{ flex: 'none' }}>{si * 6 + i + 12}A</span><span className="ell">{it.title.toUpperCase()}</span></div>
            {holes(7)}
          </button>)}
        </div>
      </Row>
    </div>)}
  </>
}

function Bookshelf() {
  const tap = useTap()
  return <>
    <Listen />
    {(['albums', 'recent', 'madeForYou', 'daily'] as const).map((k) => {
      const [face, ...spines] = S[k].items
      return <div key={k}>
        <Head s={S[k]} />
        <div className="hscroll" style={{ display: 'flex', alignItems: 'flex-end', gap: 3, padding: '0 18px', overflowX: 'auto' }}>
          <button className="pbtn" onClick={tap(face)} style={{ flex: 'none', width: 150 }}><Art src={itemArt(face)} radius={2} ratio={0.72} style={{ boxShadow: '4px 6px 14px rgba(0,0,0,.4)' }} /></button>
          {spines.map((it, i) => {
            const tr = trackById(it.track)
            return <button key={it.id} className="pbtn" onClick={tap(it)} style={{ flex: 'none', width: 30 + (i % 3) * 6, height: 170 + ((i * 37) % 40), borderRadius: 2, background: `linear-gradient(90deg, ${tr.palette.bg}, ${tr.palette.accent} 50%, ${tr.palette.bg})`,
              color: tr.palette.ink, display: 'grid', placeItems: 'center', boxShadow: 'inset -2px 0 0 rgba(0,0,0,.25)' }}>
              <span style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontSize: 11, fontWeight: 700, letterSpacing: 1, whiteSpace: 'nowrap', overflow: 'hidden', maxHeight: '85%' }}>{it.title.toUpperCase()}</span>
            </button>
          })}
        </div>
        <div style={{ height: 12, margin: '0 10px', borderRadius: 3, background: 'linear-gradient(#7a5434, #4a3020)', boxShadow: '0 8px 14px rgba(0,0,0,.35)' }} />
      </div>
    })}
  </>
}

function Ticket({ it, n }: { it: Item; n: number }) {
  const tap = useTap()
  const notch = 'radial-gradient(circle at 0 50%, transparent 10px, #000 10.5px) left / 51% 100% no-repeat, radial-gradient(circle at 100% 50%, transparent 10px, #000 10.5px) right / 51% 100% no-repeat'
  return <button className="pbtn" onClick={tap(it)} style={{ flex: 'none', width: 290, height: 112, display: 'flex', background: 'var(--card)', borderRadius: 10, textAlign: 'left',
    WebkitMask: notch, mask: notch, border: '1px solid var(--hairline)' }}>
    <Art src={itemArt(it)} size={112} radius={0} style={{ borderRadius: '10px 0 0 10px' }} />
    <div style={{ flex: 1, padding: '10px 12px', minWidth: 0 }}>
      <div style={{ fontSize: 9, letterSpacing: 2, color: 'var(--accent)', fontWeight: 800 }}>ADMIT ONE</div>
      <div className="ell" style={{ ...T.title, marginTop: 2, fontSize: 15 }}>{it.title}</div><div className="ell" style={T.sub}>{it.subtitle}</div>
      <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 8, fontFamily: 'ui-monospace, Menlo, monospace' }}>ROW {String.fromCharCode(65 + (n % 8))} · SEAT {n + 11}</div>
    </div>
    <div style={{ width: 46, borderLeft: '2px dashed var(--hairline)', display: 'grid', placeItems: 'center' }}>
      <span style={{ writingMode: 'vertical-rl', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12, color: 'var(--accent)', fontWeight: 700 }}>No.{String(n * 137 % 1000).padStart(4, '0')}</span>
    </div>
  </button>
}

function TicketStubs() {
  return <>
    <Listen />
    {(['picks', 'albums', 'madeForYou', 'recent', 'daily'] as const).map((k, si) => <div key={k}>
      <Head s={S[k]} />
      <Row gap={12}>{S[k].items.map((it, i) => <Ticket key={it.id} it={it} n={si * 7 + i + 1} />)}</Row>
    </div>)}
  </>
}

export const HOME_LAYOUTS: Record<HomeStyle, () => ReactNode> = {
  signature: Signature, nativeElegance: NativeElegance, cinematic: Cinematic, mosaicFlow: MosaicFlow, editorialStudio: EditorialStudio,
  coverStories: CoverStories, compactDaily: CompactDaily, modularBento: ModularBento, artistFirst: ArtistFirst, coverflow: Coverflow,
  galleryWall: GalleryWall, recordCrate: RecordCrate, cardDeck: CardDeck, polaroidWall: PolaroidWall, radioDial: RadioDial,
  timeline: Timeline, mixtape: Mixtape, filmStrip: FilmStrip, bookshelf: Bookshelf, ticketStubs: TicketStubs,
  ...MORE_LAYOUTS, ...CONCEPT_LAYOUTS,
}

