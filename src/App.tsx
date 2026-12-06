import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react'
import { Eclipse } from './phone/Icon'
import { HomePage } from './site/HomePage'
import { PageSkeleton } from './site/Skeleton'

const Playground = lazy(() => import('./site/Playground'))
const Studio = lazy(() => import('./site/Studio'))
const PacksPage = lazy(() => import('./site/PacksPage'))
import { trackView } from './site/track'
const DownloadCentre = lazy(() => import('./site/DownloadCentre'))
const Admin = lazy(() => import('./site/Admin'))

const route = () => location.hash.replace(/^#\/?/, '').split(/[?#]/)[0] || ''
function useRoute() {
  return useSyncExternalStore((l) => { addEventListener('hashchange', l); return () => removeEventListener('hashchange', l) }, route, route)
}

let toastSet: ((s: string | null) => void) | null = null
export const toast = (s: string) => toastSet?.(s)

export function App() {
  const r = useRoute()
  const [msg, setMsg] = useState<string | null>(null)
  toastSet = setMsg
  useEffect(() => { if (msg) { const t = setTimeout(() => setMsg(null), 2200); return () => clearTimeout(t) } }, [msg])
  useEffect(() => { window.scrollTo(0, 0); trackView(r) }, [r])
  const link = (href: string, label: string, id: string) => <a href={href} aria-current={r === id ? 'page' : undefined}>{label}</a>
  return <>
    <a href="#main" className="btn small" style={{ position: 'absolute', left: -9999 }} onFocus={(e) => (e.currentTarget.style.left = '12px')} onBlur={(e) => (e.currentTarget.style.left = '-9999px')}>Skip to content</a>
    <header className="nav">
      <div className="wrap">
        <a href="#/" className="brand" aria-label="VELORA home"><Eclipse size={28} /><span>VELORA</span></a>
        <nav className="nav-links" aria-label="Site">
          {link('#/', 'Overview', '')}{link('#/playground', 'Playground', 'playground')}{link('#/studio', 'Theme Studio', 'studio')}{link('#/packs', 'Packs', 'packs')}{link('#/download', 'Download', 'download')}
        </nav>
      </div>
    </header>
    <main id="main">
      <Suspense fallback={<PageSkeleton />}>
        {r === 'playground' ? <Playground /> : r === 'studio' ? <Studio /> : r === 'packs' ? <PacksPage /> : r === 'download' ? <DownloadCentre /> : r === 'admin' ? <Admin /> : <HomePage />}
      </Suspense>
    </main>
    <footer className="site">
      <div className="wrap" style={{ display: 'flex', gap: 24, flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <div>VELORA · Feel every sound.<br />Based on <a href="https://github.com/kushagrasinghx/BitChord" target="_blank" rel="noreferrer">BitChord</a> by Kushagra Singh · GPL-3.0</div>
        <div style={{ maxWidth: 520 }}>The previews use made-up releases, artwork drawn by this site and audio synthesised in your browser. No music service or account is connected.</div>
      </div>
    </footer>
    {msg && <div className="toast" role="status">{msg}</div>}
  </>
}
