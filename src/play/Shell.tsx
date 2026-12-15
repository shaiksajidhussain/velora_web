// VELORA Web's app shell: the website's phone renderer (home layouts, now playing, mini player, tab bar) filling the
// real screen instead of a device mock, with safe-area handling, YouTube's visible player and the real-data screens.
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { PhoneContext, type PhoneCtx, type PlayerPane, type Screen } from '../phone/context'
import { AppHeader, MiniPlayer, TabBar } from '../phone/parts'
import { HOME_LAYOUTS } from '../phone/home'
import { NowPlaying } from '../phone/player'
import { resolveTheme, useAppearance } from '../engine/appearance'
import { backgroundLayer } from '../engine/backgrounds'
import { rgba, toHex } from '../engine/color'
import { usePlayer, warmYouTube, providerOfCurrent, resizeYouTube, next, useCurrentTrack } from './player'
import { useContentVersion, useListVersion } from './content'
import { loadHome, refreshPersonal } from './data'
import { useToast, useNav, setNav } from './ui'
import { useStore } from './store'
import { Explore, LibraryPage, Profile, Radio, SearchPage, SettingsPage, Detail, TrackMenu, AppearanceOverlay, StudioOverlay } from './screens'

const MIN = 200   // YouTube's minimum visible player size
type Mode = 'off' | 'now' | 'float'

/** Puts YouTube's one persistent iframe where it belongs, without ever moving it in the DOM (so the song never restarts):
 *  over the Now Playing artwork when the player is open, in a small card above the mini player everywhere else. */
function usePlacement(root: React.RefObject<HTMLDivElement | null>, wrap: React.RefObject<HTMLDivElement | null>, strip: React.RefObject<HTMLDivElement | null>, mode: Mode) {
  useEffect(() => {
    let raf = 0, last = ''
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const r = root.current, w = wrap.current; if (!r || !w) return
      const R = r.getBoundingClientRect()
      let x = 0, y = -4000, wd = MIN, ht = MIN, radius = 0, showStrip = false
      if (mode === 'now') {
        const sheet = r.querySelector('.sheet.open') as HTMLElement | null
        let art: DOMRect | null = null, rad = 0
        if (sheet) {
          const S = sheet.getBoundingClientRect(); let area = 0
          for (const im of Array.from(sheet.querySelectorAll('img'))) {
            const b = im.getBoundingClientRect()
            if (b.width < 140 || b.height < 140 || b.width * b.height > S.width * S.height * 0.5 || b.left < S.left - 4 || b.right > S.right + 4 || b.top < S.top - 4) continue
            if (b.width * b.height > area) { area = b.width * b.height; art = b; rad = parseFloat(getComputedStyle(im).borderTopLeftRadius) || parseFloat(getComputedStyle(im.parentElement!).borderTopLeftRadius) || 0 }
          }
          if (!art) { const sw = Math.min(S.width - 32, 380); const h = Math.max(MIN, Math.round(sw * 9 / 16)); art = new DOMRect(S.left + (S.width - sw) / 2, S.top + 64, sw, h) }
        }
        if (art) { wd = Math.max(MIN, art.width); ht = Math.max(MIN, art.height); x = art.left - (wd - art.width) / 2 - R.left; y = art.top - (ht - art.height) / 2 - R.top; radius = Math.min(rad, 28) }
      } else if (mode === 'float') {
        const b = r.querySelector('.bottom'); const B = b?.getBoundingClientRect()
        if (B) { wd = ht = 208; x = 14; y = B.top - R.top - ht - 38; showStrip = true }
      }
      const key = `${Math.round(x)},${Math.round(y)},${Math.round(wd)},${Math.round(ht)},${radius}`
      if (key !== last) {
        last = key; Object.assign(w.style, { left: x + 'px', top: y + 'px', width: wd + 'px', height: ht + 'px', borderRadius: radius + 'px' })
        if (strip.current) Object.assign(strip.current.style, { left: x + 'px', top: y - 30 + 'px', width: wd + 'px', display: showStrip ? 'flex' : 'none' })
        resizeYouTube()
      }
    }
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf)
  }, [mode, root, wrap, strip])
}

export const Shell = memo(function Shell() {
  const a = useAppearance()
  const [screen, setScreen] = useState<Screen>('home')
  const [playerOpen, setPlayerOpen] = useState(false)
  const [pane, setPane] = useState<PlayerPane>('player')
  const [menu, setMenu] = useState(false)
  const nav = useNav()
  const toast = useToast()
  useContentVersion()
  const listVersion = useListVersion()
  const rootRef = useRef<HTMLDivElement>(null), wrapRef = useRef<HTMLDivElement>(null), stripRef = useRef<HTMLDivElement>(null)
  const scrolls = useRef<Record<string, number>>({})
  useStore((d) => d.history.length + d.favourites.length)   // personal shelves follow the store
  const go = useCallback((s: Screen) => { setScreen(s); setPlayerOpen(false); setNav({ detail: null }) }, [])
  const openPlayer = useCallback((p: PlayerPane = 'player') => { setPane(p); setPlayerOpen(true) }, [])
  const closePlayer = useCallback(() => { setPlayerOpen(false); setMenu(false) }, [])

  const id = usePlayer((s) => s.queue[s.index])
  const provider = usePlayer((s) => s.queue[s.index] && providerOfCurrent())
  const r = useMemo(() => resolveTheme(a, id ?? 't1'), [a, id])
  const ctx: PhoneCtx = { a, r, still: false, screen, go, playerOpen, pane, openPlayer, closePlayer, setPane, menu, setMenu }

  useEffect(() => { warmYouTube(); loadHome() }, [])
  useEffect(() => { refreshPersonal() }, [])
  useEffect(() => { if (screen === 'home') refreshPersonal() }, [screen])
  // Back button / swipe-back closes the player or a detail page before leaving the app.
  useEffect(() => {
    const on = () => { if (playerOpen) setPlayerOpen(false); else if (nav.detail) setNav({ detail: null }) }
    addEventListener('popstate', on); return () => removeEventListener('popstate', on)
  }, [playerOpen, nav.detail])
  useEffect(() => { if (playerOpen || nav.detail) history.pushState({ v: 1 }, '') }, [playerOpen, nav.detail])

  const status = usePlayer((p) => p.status), notice = usePlayer((p) => p.notice), cur = useCurrentTrack()
  const [dismissed, setDismissed] = useState<string | null>(null)
  const ytShown = provider === 'youtube' && status !== 'idle' && status !== 'error'
  const mode: Mode = !ytShown ? 'off' : playerOpen ? 'now' : 'float'
  usePlacement(rootRef, wrapRef, stripRef, mode)
  const showNotice = !!notice && dismissed !== id
  const key = screen + a.home + (nav.detail?.id ?? '')

  const layer = backgroundLayer(a.background, r.accent, r.canvasFill, r.dark, a.bgIntensity, a.bgBrightness, id ?? 't1')
  const vars = {
    '--canvas': a.background === 'pureBlack' ? '#000' : toHex(r.canvas), '--elevated': toHex(r.elevated), '--accent': toHex(r.accent),
    '--text': r.text, '--text2': r.text2, '--text3': r.text3, '--hairline': r.hairline, '--card': r.card, '--glass': r.glass,
    '--radius': `${r.radius}px`, '--accent-soft': rgba(r.accent, 0.18), colorScheme: r.dark ? 'dark' : 'light',
  } as CSSProperties
  const Home = HOME_LAYOUTS[a.home]
  const cinematicTop = screen === 'home' && a.home === 'cinematic' && !nav.detail
  const content = nav.detail ? <Detail d={nav.detail} /> : (() => {
    switch (screen) {
      case 'home': return <><AppHeader onPalette={() => setNav({ overlay: 'appearance' })} /><Home key={listVersion} /></>
      case 'explore': return <Explore />
      case 'search': return <SearchPage />
      case 'library': return <LibraryPage />
      case 'radio': return <Radio />
      case 'profile': return <Profile />
      case 'settings': return <SettingsPage />
    }
  })()
  const safeTop = 'calc(env(safe-area-inset-top) + 8px)'

  return <PhoneContext.Provider value={ctx}>
    <div ref={rootRef} className={`play-root screen ${a.platform}`} style={{ ...vars, fontFamily: a.platform === 'android' ? 'var(--android-font)' : 'var(--ios-font)' }}>
      <div className="canvas" style={{ background: layer?.base ?? r.canvasFill }} />
      {layer && layer.image !== 'none' && <div className="canvas" style={{ backgroundImage: layer.image, backgroundSize: 'cover', opacity: layer.opacity, filter: layer.filter }} />}
      <div className="stage" style={{ top: 0 }}>
        <div className="content vscroll" key={key} style={{ paddingTop: cinematicTop ? 0 : safeTop }}
          ref={(el) => { if (el && el.dataset.k !== key) { el.dataset.k = key; el.scrollTop = scrolls.current[key] ?? 0 } }} onScroll={(e) => { scrolls.current[key] = e.currentTarget.scrollTop }}>
          <div style={{ position: 'relative', isolation: 'isolate', paddingTop: cinematicTop ? 110 : 0 }}>{content}</div>
          <div style={{ height: 190 }} />
        </div>
        {showNotice && !playerOpen && <div className="play-notice" role="alert"><div>{notice}</div><div style={{ display: 'flex', gap: 8, marginTop: 8 }}><button className="play-pill on" onClick={() => { setDismissed(id ?? null); next() }}>Next song</button><button className="play-pill" onClick={() => setDismissed(id ?? null)}>Dismiss</button></div></div>}
        <div className="bottom"><MiniPlayer /><TabBar /></div>
        <div className={`sheet ${playerOpen ? 'open' : ''}`} aria-hidden={!playerOpen}>{playerOpen && <NowPlaying />}{playerOpen && showNotice && <div className="play-notice" style={{ bottom: 'auto', top: 80 }} role="alert">{notice}</div>}</div>
      </div>
      {/* YouTube's official player: one persistent iframe, always visible while a YouTube song is current, never covered. */}
      <div ref={stripRef} className="play-yt-strip" style={{ display: 'none' }}><span className="ell">{cur.title}</span><button className="pbtn" onClick={() => openPlayer('player')}>Open</button></div>
      <div ref={wrapRef} id="velora-yt-wrap" aria-label="YouTube player"><div id="velora-yt" /></div>
      {nav.menu && <TrackMenu id={nav.menu} />}
      {nav.overlay === 'appearance' && <AppearanceOverlay />}
      {nav.overlay === 'studio' && <StudioOverlay />}
      {toast && <div className="play-toast" role="status">{toast}</div>}
    </div>
  </PhoneContext.Provider>
})
