// Placeholder shapes shown while something loads, so the page keeps its layout instead of jumping when the content arrives.
import type { CSSProperties } from 'react'

const sk = (style: CSSProperties) => <span className="sk" style={style} aria-hidden />

/** Song-row placeholders: cover, two text lines and a time, like SongRow. */
export function SkelRows({ n = 8, pad = 18 }: { n?: number; pad?: number }) {
  return <div role="status" aria-label="Loading" style={{ display: 'grid', gap: 2 }}>
    {Array.from({ length: n }, (_, i) => <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: `7px ${pad}px` }}>
      {sk({ width: 46, height: 46, borderRadius: 7, flex: 'none', animationDelay: `${i * 70}ms` })}
      <div style={{ flex: 1, display: 'grid', gap: 8 }}>{sk({ height: 12, width: `${48 + ((i * 17) % 34)}%`, borderRadius: 6, animationDelay: `${i * 70}ms` })}{sk({ height: 10, width: `${28 + ((i * 11) % 24)}%`, borderRadius: 6, animationDelay: `${i * 70}ms` })}</div>
    </div>)}
  </div>
}

/** Card placeholders: a square cover with two text lines, for album and artist rails. */
export function SkelCards({ n = 6, size = 180, round = false }: { n?: number; size?: number; round?: boolean }) {
  return <div className="sk-rail" role="status" aria-label="Loading">
    {Array.from({ length: n }, (_, i) => <div key={i} style={{ width: size, flex: 'none', display: 'grid', gap: 9 }}>
      {sk({ width: size, height: size, borderRadius: round ? '50%' : 14, animationDelay: `${i * 80}ms` })}
      {sk({ height: 12, width: '70%', borderRadius: 6, margin: round ? '0 auto' : 0 })}{sk({ height: 10, width: '45%', borderRadius: 6, margin: round ? '0 auto' : 0 })}
    </div>)}
  </div>
}
