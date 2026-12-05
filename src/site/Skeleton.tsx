// Skeleton placeholders: the shape of what's coming, shimmering while it loads, in place of
// "Loading…" text. Screen readers hear one "Loading" per placeholder group, not every bar.
import type { CSSProperties } from 'react'

export function Skel({ w = '100%', h = 14, r = 8, style }: { w?: number | string; h?: number | string; r?: number; style?: CSSProperties }) {
  return <span className="skel" aria-hidden="true" style={{ width: w, height: h, borderRadius: r, ...style }} />
}

/** While a page's code downloads: a heading, a line of text and a grid of panels. */
export function PageSkeleton() {
  return <div className="wrap" role="status" aria-label="Loading" style={{ paddingTop: 34, paddingBottom: 60, display: 'grid', gap: 12 }}>
    <Skel w={90} h={12} />
    <Skel w="min(420px, 70%)" h={40} r={12} />
    <Skel w="min(560px, 90%)" h={14} />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 22, marginTop: 18 }}>
      {[0, 1].map((i) => <div key={i} className="panel" style={{ padding: 20, display: 'grid', gap: 12 }}>
        <Skel w="40%" h={12} /><Skel w="70%" h={26} r={10} /><Skel h={12} /><Skel w="85%" h={12} /><Skel w={170} h={38} r={99} />
      </div>)}
    </div>
  </div>
}

/** A release card's shape: eyebrow, title, download button, details and checksum row. */
export function ReleaseCardSkeleton() {
  return <div className="panel" role="status" aria-label="Loading release" style={{ padding: 20, display: 'grid', gap: 12 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
      <div style={{ display: 'grid', gap: 8, flex: '1 1 160px' }}><Skel w={110} h={11} /><Skel w="80%" h={26} r={10} /></div>
      <Skel w={190} h={40} r={99} />
    </div>
    <Skel w="75%" h={12} />
    <Skel h={12} /><Skel w="60%" h={12} />
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Skel w={56} h={12} /><Skel w="50%" h={12} /><Skel w={60} h={28} r={99} /></div>
  </div>
}

/** Rows of a list: a title line and a detail line each. */
export function RowsSkeleton({ rows = 3 }: { rows?: number }) {
  return <div role="status" aria-label="Loading" style={{ display: 'grid', gap: 10 }}>
    {Array.from({ length: rows }, (_, i) => <div key={i} className="panel" style={{ padding: 16, display: 'grid', gap: 8 }}>
      <Skel w="45%" h={16} /><Skel w="80%" h={12} />
    </div>)}
  </div>
}
