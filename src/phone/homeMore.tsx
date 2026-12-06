// The fourteen newer Home layouts, as in the apps: Top Picks, Quick Picks, Shortcut Grid, Mood Gradient,
// Story Rings, Neon Night, Daily Mix Tiles, Magazine Cover, Vinyl Wall, Minimal Mono, Spotlight,
// Chapters, Typeset and Glass Gallery. Each draws the same demo feed in its own structure.
import { useState, type CSSProperties, type ReactNode } from 'react'
import { Art, Row } from './parts'
import { itemArt } from '../demo/artwork'
import type { Item, Section } from '../demo/content'
import type { HomeStyle } from '../engine/definitions'
import { Card, Disc, Head, Listen, S, T, useTap } from './home'

const SHELVES = ['picks', 'madeForYou', 'recent', 'albums', 'daily'] as const
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace'

/** A hue taken from an item, so each shelf or tile keeps its own colour from run to run. */
const hueOf = (it: Item) => [...it.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7)
const flat = (...keys: (keyof typeof S)[]) => keys.flatMap((k) => S[k].items)
const chunk = <T,>(list: T[], n: number) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))

function ListRow({ it, art = 44, mono, grey }: { it: Item; art?: number; mono?: boolean; grey?: boolean }) {
  const tap = useTap()
  return <button className="pbtn" onClick={tap(it)} style={{ display: 'flex', gap: 10, alignItems: 'center', textAlign: 'left', width: '100%', padding: '4px 0' }}>
    <Art src={itemArt(it)} size={art} radius={mono ? 2 : 6} style={grey ? { filter: 'grayscale(1)' } : undefined} />
    <div style={{ minWidth: 0 }}>
      <div className="ell" style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text)', fontFamily: mono ? MONO : undefined }}>{it.title}</div>
      <div className="ell" style={{ fontSize: 11.5, color: 'var(--text2)', fontFamily: mono ? MONO : undefined }}>{it.subtitle}</div>
    </div>
  </button>
}

// Top Picks: tall picture cards first, then square covers with the title under each.
function TopPicks() {
  return <>
    <Listen />
    {SHELVES.map((k, i) => <div key={k}><Head s={S[k]} />
      <Row gap={12}>{S[k].items.map((it) => i === 0
        ? <Card key={it.id} it={it} w={150} radius={16} ratio={3 / 4} />
        : <Card key={it.id} it={it} w={128} radius={10} />)}</Row></div>)}
  </>
}

// Quick Picks: songs four to a column, collections in a two-row grid, a label over every heading.
function QuickPicks() {
  return <>
    <Listen />
    <Head s={{ id: 'quick', eyebrow: 'Start radio from a song', title: 'Quick picks', items: [] }} />
    <Row gap={18}>{chunk(flat('recent', 'picks', 'albums'), 4).map((col, i) =>
      <div key={i} style={{ width: 268, flex: 'none', display: 'grid', gap: 6, scrollSnapAlign: 'start' }}>{col.map((it) => <ListRow key={it.id} it={it} art={48} />)}</div>)}</Row>
    <Head s={S.madeForYou} />
    <div className="hscroll" style={{ display: 'grid', gridAutoFlow: 'column', gridTemplateRows: 'repeat(2, auto)', gridAutoColumns: 116, gap: 12, padding: '0 18px', overflowX: 'auto' }}>
      {S.madeForYou.items.concat(S.daily.items).map((it) => <Card key={it.id} it={it} w={116} radius={8} />)}
    </div>
    {(['albums', 'artists'] as const).map((k) => <div key={k}><Head s={S[k]} /><Row>{S[k].items.map((it) => <Card key={it.id} it={it} w={120} radius={8} round={k === 'artists'} center={k === 'artists'} />)}</Row></div>)}
  </>
}

// Shortcut Grid: filter chips, eight tiles two to a row, then big square cards.
function ShortcutGrid() {
  const tap = useTap()
  const tiles = flat('recent', 'picks', 'madeForYou').slice(0, 8)
  return <>
    <Listen />
    <div style={{ display: 'flex', gap: 8, padding: '12px 18px 0' }}>{['All', 'Music', 'Podcasts'].map((c, i) =>
      <span key={c} style={{ padding: '7px 14px', borderRadius: 99, fontSize: 13, fontWeight: 600, background: i ? 'var(--card)' : 'var(--accent)', color: i ? 'var(--text)' : 'var(--onAccent, #000)' }}>{c}</span>)}</div>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, padding: '14px 18px 0' }}>
      {tiles.map((it) => <button key={it.id} className="pbtn" onClick={tap(it)} style={{ display: 'flex', alignItems: 'center', gap: 10, borderRadius: 8, overflow: 'hidden', background: 'var(--card)', textAlign: 'left' }}>
        <Art src={itemArt(it)} size={48} radius={0} /><span className="ell" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text)', paddingRight: 8 }}>{it.title}</span></button>)}
    </div>
    {(['albums', 'madeForYou', 'daily'] as const).map((k) => <div key={k}><Head s={S[k]} /><Row>{S[k].items.map((it) => <Card key={it.id} it={it} w={160} radius={10} />)}</Row></div>)}
  </>
}

// Mood Gradient: each shelf on a band of colour from its first cover.
function MoodGradient() {
  return <>
    <Listen />
    {SHELVES.map((k) => {
      const h = hueOf(S[k].items[0])
      return <div key={k} style={{ marginTop: 14, background: `linear-gradient(180deg, hsl(${h} 55% 30% / .85), transparent 78%)`, paddingBottom: 6 }}>
        <Head s={S[k]} eyebrow={false} style={{ paddingTop: 18 }} />
        <Row gap={14}>{S[k].items.map((it) => <Card key={it.id} it={it} w={150} radius={22} />)}</Row>
      </div>
    })}
  </>
}

// Story Rings: round covers in glowing rings, then tall picture cards.
function StoryRings() {
  const tap = useTap()
  const rings = flat('artists', 'picks', 'recent').slice(0, 9)
  return <>
    <Listen />
    <Row gap={14} style={{ paddingTop: 12 }}>{rings.map((it, i) =>
      <button key={it.id} className="pbtn" onClick={tap(it)} style={{ width: 70, flex: 'none', textAlign: 'center' }}>
        <div style={{ padding: 3, borderRadius: '50%', background: i < 5 ? 'conic-gradient(var(--accent), #ff5fa2, var(--accent))' : 'var(--hairline)', boxShadow: i < 5 ? '0 0 12px color-mix(in srgb, var(--accent) 55%, transparent)' : undefined }}>
          <div style={{ padding: 2, borderRadius: '50%', background: 'var(--bg, #000)' }}><Art src={itemArt(it)} round /></div></div>
        <div className="ell" style={{ fontSize: 11, color: 'var(--text2)', marginTop: 5 }}>{it.title}</div></button>)}</Row>
    {SHELVES.map((k, i) => <div key={k}><Head s={S[k]} />
      <Row gap={12}>{S[k].items.map((it) => <Card key={it.id} it={it} w={i === 0 ? 170 : 140} ratio={i === 0 ? 4 / 5 : 1} radius={16} />)}</Row></div>)}
  </>
}

// Neon Night: near-black, covers outlined in neon glow, monospace labels, a softly glowing dot.
function NeonNight() {
  const glow: CSSProperties = { boxShadow: '0 0 0 1px var(--accent), 0 0 16px color-mix(in srgb, var(--accent) 50%, transparent)' }
  return <div style={{ background: '#05060b', margin: '0 -0px', paddingBottom: 12 }}>
    <Listen />
    {SHELVES.map((k) => <div key={k}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '22px 18px 10px', fontFamily: MONO }}>
        <span style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--accent)', boxShadow: '0 0 10px var(--accent)' }} />
        <span style={{ fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', color: 'var(--accent)' }}>{S[k].title}</span></div>
      <Row gap={14}>{S[k].items.map((it) => <Card key={it.id} it={it} w={140} radius={12} art={glow} />)}</Row>
    </div>)}
  </div>
}

// Daily Mix Tiles: colour-blocked tiles, a big number, the cover inset at a tilt.
function DailyMixTiles() {
  const tap = useTap()
  const tiles = S.daily.items.concat(S.madeForYou.items).slice(0, 8)
  return <>
    <Listen />
    <Head s={S.daily} />
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, padding: '0 18px' }}>
      {tiles.map((it, i) => <button key={it.id} className="pbtn" onClick={tap(it)} style={{ position: 'relative', height: 150, borderRadius: 18, overflow: 'hidden', textAlign: 'left', padding: 12, background: `linear-gradient(150deg, hsl(${hueOf(it)} 62% 42%), hsl(${hueOf(it)} 55% 24%))` }}>
        <span style={{ fontSize: 40, fontWeight: 800, color: 'rgba(255,255,255,.9)', lineHeight: 1 }}>{String(i + 1).padStart(2, '0')}</span>
        <Art src={itemArt(it)} size={72} radius={8} style={{ position: 'absolute', right: -6, bottom: 10, transform: 'rotate(8deg)', boxShadow: '0 8px 18px rgba(0,0,0,.4)' }} />
        <span className="ell" style={{ position: 'absolute', left: 12, bottom: 10, right: 60, fontSize: 13, fontWeight: 700, color: '#fff' }}>{it.title}</span></button>)}
    </div>
    {(['picks', 'albums'] as const).map((k) => <div key={k}><Head s={S[k]} /><Row>{S[k].items.map((it) => <Card key={it.id} it={it} w={130} radius={12} />)}</Row></div>)}
  </>
}

// Magazine Cover: a masthead and cover lines; every shelf an article spread.
function MagazineCover() {
  const tap = useTap()
  const lead = S.albums.items[0]
  const lines = flat('picks', 'madeForYou').slice(0, 3)
  return <>
    <div style={{ padding: '18px 18px 0', textAlign: 'center' }}>
      <div style={{ fontFamily: 'var(--serif)', fontSize: 46, fontWeight: 600, letterSpacing: 6, color: 'var(--text)', lineHeight: 1 }}>VELORA</div>
      <div style={{ fontSize: 10, letterSpacing: 2.4, color: 'var(--text2)', marginTop: 6, textTransform: 'uppercase' }}>The listening issue</div></div>
    <button className="pbtn" onClick={tap(lead)} style={{ position: 'relative', display: 'block', margin: '14px 18px 0', width: 'calc(100% - 36px)', textAlign: 'left' }}>
      <Art src={itemArt(lead)} ratio={4 / 5} radius={2} />
      <div style={{ position: 'absolute', inset: 'auto 0 0 0', padding: 16, background: 'linear-gradient(transparent, rgba(0,0,0,.78))' }}>
        <div style={{ fontFamily: 'var(--serif)', fontSize: 30, fontWeight: 600, color: '#fff', lineHeight: 1.05 }}>{lead.title}</div>
        <div style={{ fontSize: 12, color: 'rgba(255,255,255,.8)', marginTop: 4 }}>{lead.subtitle}</div></div>
    </button>
    <div style={{ padding: '12px 18px 0', display: 'grid', gap: 6 }}>{lines.map((it) => <div key={it.id} style={{ fontSize: 13, color: 'var(--text)', borderTop: '1px solid var(--hairline)', paddingTop: 6 }}><b style={{ color: 'var(--accent)' }}>{it.kind.toUpperCase()}</b> · {it.title}</div>)}</div>
    {SHELVES.slice(1).map((k) => <div key={k}><Head s={S[k]} serif /><Row gap={12}>{S[k].items.map((it) => <Card key={it.id} it={it} w={128} ratio={3 / 4} radius={2} />)}</Row></div>)}
  </>
}

// Vinyl Wall: record sleeves on a wall, the lead one large, each with its disc peeking out above.
function Sleeve({ it, w }: { it: Item; w: number }) {
  const tap = useTap()
  return <button className="pbtn" onClick={tap(it)} style={{ position: 'relative', width: w, flex: 'none', paddingTop: w * 0.2, textAlign: 'left' }}>
    <Disc size={w * 0.9} style={{ position: 'absolute', top: 0, left: w * 0.05 }} />
    <div style={{ position: 'relative' }}><Art src={itemArt(it)} radius={3} style={{ boxShadow: '0 10px 22px rgba(0,0,0,.45)' }} />
      <div className="ell" style={{ ...T.title, fontSize: 12.5 }}>{it.title}</div></div>
  </button>
}
function VinylWall() {
  const items = flat('albums', 'picks', 'recent', 'madeForYou')
  const [lead, ...rest] = items
  return <>
    <Listen />
    <div style={{ padding: '14px 18px 0', display: 'flex', justifyContent: 'center' }}><Sleeve it={lead} w={210} /></div>
    <Head s={{ id: 'wall', eyebrow: 'On the wall', title: 'Your records', items: [] }} />
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 14px', padding: '0 18px' }}>{rest.slice(0, 8).map((it) => <Sleeve key={it.id} it={it} w={150} />)}</div>
  </>
}

// Minimal Mono: black and white only, grey covers, hairlines, large light lowercase type.
function MinimalMono() {
  return <div style={{ textTransform: 'lowercase', filter: 'saturate(0)' }}>
    <div style={{ padding: '22px 18px 4px', fontSize: 38, fontWeight: 200, letterSpacing: -1, color: 'var(--text)' }}>listen now</div>
    {SHELVES.map((k) => <div key={k} style={{ padding: '14px 18px 0' }}>
      <div style={{ fontSize: 22, fontWeight: 200, color: 'var(--text)', borderBottom: '1px solid var(--hairline)', paddingBottom: 6 }}>{S[k].title}</div>
      <div style={{ display: 'grid', gap: 2, marginTop: 6 }}>{S[k].items.slice(0, 4).map((it, i) => <div key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--hairline)', padding: '4px 0' }}>
        <span style={{ fontFamily: MONO, fontSize: 11, color: 'var(--text3)', width: 18 }}>{String(i + 1).padStart(2, '0')}</span><ListRow it={it} art={40} mono grey /></div>)}</div>
    </div>)}
  </div>
}

// Spotlight: one shelf at a time on a stage; switch shelves from the tabs.
function Spotlight() {
  const tabs: [string, keyof typeof S][] = [['For you', 'picks'], ['Made', 'madeForYou'], ['Recent', 'recent'], ['Albums', 'albums'], ['Daily', 'daily']]
  const [tab, setTab] = useState(0)
  const shelf = S[tabs[tab][1]]
  return <>
    <Listen />
    <div className="hscroll" style={{ display: 'flex', gap: 8, padding: '12px 18px 0', overflowX: 'auto' }}>{tabs.map(([label], i) =>
      <button key={label} className="pbtn" onClick={() => setTab(i)} style={{ padding: '7px 14px', borderRadius: 99, fontSize: 13, fontWeight: 600, flex: 'none', background: i === tab ? 'var(--accent)' : 'var(--card)', color: i === tab ? 'var(--onAccent, #000)' : 'var(--text)' }}>{label}</button>)}</div>
    <div style={{ position: 'relative', marginTop: 14, padding: '10px 0 18px' }}>
      <div style={{ position: 'absolute', inset: '-10px 0 0 0', background: 'radial-gradient(60% 70% at 50% 0%, color-mix(in srgb, var(--accent) 38%, transparent), transparent 75%)', pointerEvents: 'none' }} />
      <Row gap={16} style={{ position: 'relative' }}>{shelf.items.map((it) => <Card key={it.id} it={it} w={210} radius={14} />)}</Row>
    </div>
    <Head s={S.albums} eyebrow={false} /><Row>{S.albums.items.map((it) => <Card key={it.id} it={it} w={110} radius={8} />)}</Row>
  </>
}

// Chapters: home as a book; every shelf a numbered chapter.
function Chapters() {
  return <>
    <Listen serif />
    {SHELVES.map((k, i) => <div key={k} style={{ marginTop: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 18px', fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--accent)' }}>
        <span>Chapter {i + 1}</span><span style={{ color: 'var(--text3)' }}>p. {i * 12 + 1}</span></div>
      <div style={{ fontFamily: 'var(--serif)', fontSize: 27, fontWeight: 500, color: 'var(--text)', padding: '2px 18px 8px', borderBottom: '1px solid var(--hairline)', margin: '0 0 10px' }}>{S[k].title}</div>
      <Row gap={12}>{S[k].items.map((it) => <Card key={it.id} it={it} w={128} radius={3} />)}</Row>
    </div>)}
  </>
}

// Typeset: words first; titles set large, the cover a small plate beside them.
function Typeset() {
  const tap = useTap()
  return <>
    <Listen />
    {(['picks', 'albums', 'recent'] as const).map((k) => <div key={k}>
      <div style={{ padding: '22px 18px 6px', fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--accent)', fontWeight: 700 }}>{S[k].title}</div>
      {S[k].items.slice(0, 4).map((it) => <button key={it.id} className="pbtn" onClick={tap(it)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, width: '100%', textAlign: 'left', padding: '8px 18px', borderTop: '1px solid var(--hairline)' }}>
        <div style={{ minWidth: 0 }}><div style={{ fontSize: 30, fontWeight: 700, lineHeight: 1.04, letterSpacing: -0.8, color: 'var(--text)' }}>{it.title}</div>
          <div className="ell" style={{ fontSize: 12, color: 'var(--text2)', marginTop: 3 }}>{it.subtitle}</div></div>
        <Art src={itemArt(it)} size={56} radius={4} /></button>)}
    </div>)}
  </>
}

// Glass Gallery: each shelf on a slab of glass over its own blurred covers, in two rows.
function GlassSlab({ s }: { s: Section }) {
  return <div style={{ position: 'relative', margin: '16px 14px 0', borderRadius: 24, overflow: 'hidden', border: '1px solid var(--hairline)' }}>
    <img src={itemArt(s.items[0])} alt="" aria-hidden style={{ position: 'absolute', inset: -30, width: 'calc(100% + 60px)', height: 'calc(100% + 60px)', objectFit: 'cover', filter: 'blur(28px) saturate(1.4)', opacity: 0.7 }} />
    <div style={{ position: 'relative', background: 'rgba(255,255,255,.07)', backdropFilter: 'blur(6px)', paddingBottom: 14 }}>
      <Head s={s} />
      <div className="hscroll" style={{ display: 'grid', gridAutoFlow: 'column', gridTemplateRows: 'repeat(2, auto)', gridAutoColumns: 104, gap: 10, padding: '0 16px', overflowX: 'auto' }}>
        {s.items.map((it) => <Card key={it.id} it={it} w={104} radius={14} />)}</div>
    </div>
  </div>
}
function GlassGallery() {
  return <><Listen />{(['picks', 'madeForYou', 'albums', 'daily'] as const).map((k) => <GlassSlab key={k} s={S[k]} />)}</>
}

export const MORE_LAYOUTS: Record<Extract<HomeStyle, 'topPicks' | 'quickPicks' | 'shortcutGrid' | 'moodGradient' | 'storyRings' | 'neonNight' | 'dailyMixTiles' | 'magazineCover' | 'vinylWall' | 'minimalMono' | 'spotlight' | 'chapters' | 'typeset' | 'glassGallery'>, () => ReactNode> = {
  topPicks: TopPicks, quickPicks: QuickPicks, shortcutGrid: ShortcutGrid, moodGradient: MoodGradient, storyRings: StoryRings,
  neonNight: NeonNight, dailyMixTiles: DailyMixTiles, magazineCover: MagazineCover, vinylWall: VinylWall, minimalMono: MinimalMono,
  spotlight: Spotlight, chapters: Chapters, typeset: Typeset, glassGallery: GlassGallery,
}
