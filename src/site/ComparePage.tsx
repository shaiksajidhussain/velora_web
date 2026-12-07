import { useEffect } from 'react'
import { COUNTS } from '../engine/definitions'

type Cell = string | boolean
const OTHERS = ['Spotify', 'YouTube Music', 'Apple Music'] as const

// What the other apps offer is stated cautiously ("One fixed layout", "No"). It is based on their public
// documentation and settings as of December 2026; see the note under the table.
const ROWS: { what: string; note?: string; velora: Cell; others: [Cell, Cell, Cell] }[] = [
  { what: 'Home layouts to choose from', note: 'Cover flow, radio dial, record crate, polaroid wall and more', velora: `${COUNTS.home} layouts`, others: ['One fixed layout', 'One fixed layout', 'One fixed layout'] },
  { what: 'Build your own Home, section by section', note: 'Home Studio: a different layout for each shelf', velora: true, others: [false, false, false] },
  { what: 'Now Playing styles', note: 'Vinyl turntable, orbiting cover, typography, hi-fi and more', velora: `${COUNTS.player} styles`, others: ['One fixed player', 'One fixed player', 'One fixed player'] },
  { what: 'Ready-made Experience Packs', note: 'Theme, background, Home, Library and player in one tap', velora: `${COUNTS.packs} packs`, others: [false, false, false] },
  { what: 'Themes and backgrounds', velora: `${COUNTS.themes} themes, ${COUNTS.backgrounds} backgrounds`, others: ['Limited', 'Limited', 'Limited'] },
  { what: 'Lyrics styles', note: 'Layout, font, size, alignment and highlight', velora: '7 layouts, fully tunable', others: ['One fixed style', 'One fixed style', 'One fixed style'] },
  { what: 'Progress bar styles', velora: `${COUNTS.progress} styles`, others: ['One fixed bar', 'One fixed bar', 'One fixed bar'] },
  { what: 'Library layouts', velora: `${COUNTS.library} layouts`, others: ['One fixed layout', 'One fixed layout', 'One fixed layout'] },
  { what: 'Try every look on a live phone before installing', note: 'The Playground on this site', velora: true, others: [false, false, false] },
  { what: 'Open source', note: 'GPL-3.0, built on BitChord', velora: true, others: [false, false, false] },
]

const AHEAD: [string, string][] = [
  ['One-tap install', 'They are in the App Store and Google Play. VELORA for iPhone is installed with AltStore, SideStore or Sideloadly, and the Android build is an APK.'],
  ['Years of polish and support', 'VELORA is young and built by a very small team.'],
]

function Mark({ v, strong }: { v: Cell; strong?: boolean }) {
  if (v === true) return <span className="cmp-yes"><span aria-hidden="true">✓</span><span className="sr">Yes</span></span>
  if (v === false) return <span className="cmp-no"><span aria-hidden="true">✕</span><span className="sr">No</span></span>
  return <span className={strong ? 'cmp-strong' : 'cmp-txt'}>{v}</span>
}

export default function ComparePage() {
  useEffect(() => {
    const old = document.title
    document.title = 'Velora Music vs Spotify, YouTube Music and Apple Music'
    return () => { document.title = old }
  }, [])
  return (
    <section className="block" style={{ borderTop: 0 }}>
      <div className="wrap">
        <div className="eyebrow">Compare</div>
        <h1 className="h2" style={{ fontSize: 'clamp(34px, 4.4vw, 56px)' }}>Velora Music vs Spotify, YouTube Music and Apple Music</h1>
        <p className="lead">The big apps are great at music. VELORA is for people who want the app to look and feel the way they like. Here is what you can change in VELORA that you cannot in the others.</p>

        <div className="cmp-scroll" role="region" aria-label="Feature comparison" tabIndex={0}>
          <table className="cmp">
            <thead>
              <tr><th scope="col">Feature</th><th scope="col" className="cmp-v">VELORA</th>{OTHERS.map((o) => <th key={o} scope="col">{o}</th>)}</tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.what}>
                  <th scope="row">{r.what}{r.note && <span className="cmp-note">{r.note}</span>}</th>
                  <td className="cmp-v"><Mark v={r.velora} strong /></td>
                  {r.others.map((c, i) => <td key={i}><Mark v={c} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="h2" style={{ marginTop: 56 }}>Where they are ahead</h2>
        <p className="lead">We would rather be straight with you. These are real reasons to keep using them.</p>
        <div className="cmp-ahead">
          {AHEAD.map(([t, d]) => <div key={t} className="cmp-card"><strong>{t}</strong><p>{d}</p></div>)}
        </div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 36 }}>
          <a className="btn" href="#/playground" style={{ background: 'var(--site-accent)', color: '#1a1206', borderColor: 'transparent' }}>Try it on a live phone</a>
          <a className="btn" href="#/download">Download VELORA</a>
        </div>
        <p className="note" style={{ marginTop: 28, maxWidth: 760 }}>
          Compared in December 2026 using each service's public documentation and settings. Apps change, so a cell may be out of date; tell us and we will fix it.
          "One fixed" means the app offers no built-in way to pick a different one. Spotify, YouTube Music and Apple Music are trademarks of their owners. VELORA is not affiliated with them.
        </p>
      </div>
    </section>
  )
}
