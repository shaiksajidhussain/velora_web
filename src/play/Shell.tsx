// VELORA Web's app shell: the website's phone renderer (home layouts, now playing, mini player, tab bar) filling the
// real screen instead of a device mock, with safe-area handling, YouTube's visible player and the real-data screens.
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { PhoneContext, type PhoneCtx, type PlayerPane, type Screen } from '../phone/context'
import { AppHeader, MiniPlayer, TabBar } from '../phone/parts'
import { HOME_LAYOUTS } from '../phone/home'
import { NowPlaying } from '../phone/player'
import { resolveTheme, useAppearance } from '../engine/appearance'
import { backgroundLayer } from '../engine/backgrounds'
import { setBackgroundSize } from '../engine/backgroundsMore'
import { rgba, toHex } from '../engine/color'
import { usePlayer, currentTrack, warmYouTube, resizeYouTube, next } from './player'
import { useContentVersion, useListVersion } from './content'
import { loadHome, refreshPersonal } from './data'
import { useToast, useNav, setNav } from './ui'
import { useStore } from './store'
import { useSwipeDown } from './swipedown'
import { DesktopHome } from './desktopHome'
import { DesktopPlayerBar, DesktopNowPlaying, DesktopTopbar, Sidebar, useLayout, useDesktopKeys } from './desktop'
import { Explore, LibraryPage, Profile, Radio, SearchPage, SettingsPage, Detail, TrackMenu, AppearanceOverlay, StudioOverlay } from './screens'

function useWindowHeight(on: boolean) {
  const [h, setH] = useState(() => innerHeight)
  useEffect(() => { if (!on) return; const f = () => setH(innerHeight); f(); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [on])
  return h
}
const MIN = 200   // YouTube's minimum visible player size
type Mode = 'off' | 'now' | 'dock'

/** Positions one persistent iframe over a reserved dock or the Now Playing artwork without moving/remounting its DOM node. */
function usePlacement(root: React.RefObject<HTMLDivElement | null>, wrap: React.RefObject<HTMLDivElement | null>, dock: React.RefObject<HTMLDivElement | null>, mode: Mode, compact: boolean, onPane: boolean) {
  const paneOpen = useRef(onPane); paneOpen.current = onPane
  const w0 = wrap
  useEffect(() => {
    let raf = 0, last = '', ran = 0
    const born = performance.now()
    const tick = () => {
      raf = requestAnimationFrame(tick)
      // Every frame while something is moving (just after a change: the sheet slides in), then ~8 times a second. Nothing at all when YouTube isn't shown.
      const now = performance.now(); if (now - born > 900 && now - ran < 120) return; ran = now
      const r = root.current, w = wrap.current; if (!r || !w) return
      const R = r.getBoundingClientRect()
      let x = 0, y = -4000, wd = MIN, ht = MIN, radius = 0
      if (mode === 'now') {
        // A compact 16:9 player sitting directly above the song details (so no gap), at least 200 px tall as YouTube requires.
        // The artwork squares of the layout are hidden while it is there; backdrops and decorations stay.
        const sheet = r.querySelector('.sheet.open') as HTMLElement | null
        if (sheet) {
          const S = sheet.getBoundingClientRect()
          for (const im of Array.from(sheet.querySelectorAll('img'))) {
            const b = im.getBoundingClientRect()
            const big = b.width >= 140 && b.height >= 140 && b.width * b.height <= S.width * S.height * 0.5 && b.left >= S.left - 4 && b.right <= S.right + 4 && b.top >= S.top - 4
            if (big) im.setAttribute('data-yt-hide', ''); else im.removeAttribute('data-yt-hide')
          }
          const T = sheet.querySelector('[data-np-titles]')?.getBoundingClientRect()
          // Songs from YouTube Music's "art track" uploads are square (album art on black), so they get a square player; music videos get 16:9.
          const square = /googleusercontent|ggpht/.test(currentTrack().art ?? '')
          const room = T ? T.top - 16 - (S.top + 88) : 9999
          if (compact) { wd = square ? MIN : Math.round(MIN * 16 / 9); ht = MIN }   // lyrics and queue are the content here: the player takes the smallest size YouTube allows
          else if (square) { wd = ht = Math.max(MIN, Math.min(S.width - 48, 320, room)) } else { wd = Math.min(S.width - 32, 400); ht = Math.max(MIN, Math.min(Math.round(wd * 9 / 16), room)) }
          radius = 14
          x = S.left + (S.width - wd) / 2 - R.left
          y = (paneOpen.current || !T) ? S.bottom - 196 - ht - R.top : T.top - ht - 16 - R.top   // over a lyrics/queue pane: low, above the transport, so the current line stays visible
        }
      } else if (mode === 'dock') {
        const D = dock.current?.getBoundingClientRect()
        if (D) { wd = D.width; ht = D.height; x = D.left - R.left; y = D.top - R.top; radius = 14 }
      }
      const key = `${Math.round(x)},${Math.round(y)},${Math.round(wd)},${Math.round(ht)},${radius}`
      if (key !== last) {
        last = key; Object.assign(w.style, { left: x + 'px', top: y + 'px', width: wd + 'px', height: ht + 'px', borderRadius: radius + 'px' })
        resizeYouTube()
      }
    }
    if (mode === 'off') { if (w0.current) Object.assign(w0.current.style, { left: '0px', top: '-4000px' }); return }
    raf = requestAnimationFrame(tick); return () => { cancelAnimationFrame(raf); root.current?.querySelectorAll('[data-yt-hide]').forEach((e) => e.removeAttribute('data-yt-hide')) }
  }, [mode, root, wrap, dock, compact])
}

export const Shell = memo(function Shell() {
  const a = useAppearance()
  const [screen, setScreen] = useState<Screen>('home')
  const [playerOpen, setPlayerOpen] = useState(false)
  const [pane, setPane] = useState<PlayerPane>('player')
  const [menu, setMenu] = useState(false)
  const nav = useNav()
  const layout = useLayout(), desk = layout !== 'phone', tab = layout === 'tablet'
  // Short windows (a laptop browser is often 650px tall): the player layouts are drawn for ~740px of height, so the panel is scaled down to fit instead of clipping its controls.
  const vh = useWindowHeight(desk), fit = desk ? Math.min(1, vh / 740) : 1
  const toast = useToast()
  useContentVersion()
  const listVersion = useListVersion()
  const rootRef = useRef<HTMLDivElement>(null), wrapRef = useRef<HTMLDivElement>(null), dockRef = useRef<HTMLDivElement>(null)
  const scrolls = useRef<Record<string, number>>({})
  useStore((d) => d.history.length + d.favourites.length)   // personal shelves follow the store
  const go = useCallback((s: Screen) => { setScreen(s); setPlayerOpen(false); setNav({ detail: null }) }, [])
  const openPlayer = useCallback((p: PlayerPane = 'player') => { setPane(p); setPlayerOpen(true) }, [])
  const closePlayer = useCallback(() => { setPlayerOpen(false); setMenu(false) }, [])

  const id = usePlayer((s) => s.queue[s.index])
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

  const status = usePlayer((p) => p.status), notice = usePlayer((p) => p.notice)
  const [dismissed, setDismissed] = useState<string | null>(null)
  const embedOn = usePlayer((p) => p.via === 'embed')
  const [stuck, setStuck] = useState(false)
  const ytShown = embedOn && status !== 'idle' && status !== 'error'
  const panelVisible = playerOpen || (desk && ytShown && stuck)
  // Closing the player (chevron, back or drag down) takes the video away; the sound keeps playing and the mini player stays.
  const mobileDocked = false
  // The video stays out of sight and the artwork shows. If a song is stuck loading (a phone that wants the video tapped once to start), the video comes back until it plays.
  useEffect(() => { setStuck(false); if (status !== 'loading') return; const t = setTimeout(() => setStuck(true), 4000); return () => clearTimeout(t) }, [status, id])
  const mode: Mode = !ytShown || !panelVisible || !stuck ? 'off' : 'now'
  useDesktopKeys(playerOpen, closePlayer)
  const sheetRef = useRef<HTMLDivElement>(null)
  useSwipeDown(sheetRef, playerOpen && layout !== 'desktop', closePlayer)
  usePlacement(rootRef, wrapRef, dockRef, mode, pane !== 'player' || a.player === 'lyricsFirst' || a.player === 'queueFocus', pane !== 'player')
  const showNotice = !!notice && dismissed !== id
  const key = screen + a.home + (nav.detail?.id ?? '')

  setBackgroundSize(desk ? innerWidth : 390, desk ? innerHeight : 844)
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
      case 'home': return layout === 'desktop' ? <DesktopHome key={listVersion} /> : <div className="homewrap"><AppHeader onPalette={() => setNav({ overlay: 'appearance' })} /><Home key={listVersion} /></div>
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
    <div ref={rootRef} className={`play-root screen ${a.platform}${desk ? ' desk' : ''}${tab ? ' tab' : ''}${desk && panelVisible ? ' np-open' : ''}${mobileDocked ? ' yt-docked' : ''}`} style={{ ...vars, ...(desk && fit < 1 ? { '--np-w': `${Math.round(440 * fit)}px` } : {}), fontFamily: a.platform === 'android' ? 'var(--android-font)' : 'var(--ios-font)' }}>
      <div className="canvas" style={{ background: layer?.base ?? r.canvasFill }} />
      {layer && layer.image !== 'none' && <div className="canvas" style={{ backgroundImage: layer.image, backgroundSize: 'cover', opacity: layer.opacity, filter: layer.filter }} />}
      {desk && <Sidebar rail={tab} />}
      <div className="stage" style={{ top: 0 }}>
        {!tab && desk && <DesktopTopbar />}
        <div className="content vscroll" key={key} style={{ paddingTop: cinematicTop ? 0 : safeTop }}
          ref={(el) => { if (el && el.dataset.k !== key) { el.dataset.k = key; el.scrollTop = scrolls.current[key] ?? 0; el.toggleAttribute('data-scrolled', el.scrollTop > 4) } }} onScroll={(e) => { const t = e.currentTarget; scrolls.current[key] = t.scrollTop; t.toggleAttribute('data-scrolled', t.scrollTop > 4) }}>
          <div style={{ position: 'relative', isolation: 'isolate', paddingTop: cinematicTop ? 110 : 0 }}>{content}</div>
          <div style={{ height: 190 }} />
        </div>
        {showNotice && !playerOpen && <div className="play-notice" role="alert"><div>{notice}</div><div style={{ display: 'flex', gap: 8, marginTop: 8 }}><button className="play-pill on" onClick={() => { setDismissed(id ?? null); next() }}>Next song</button><button className="play-pill" onClick={() => setDismissed(id ?? null)}>Dismiss</button></div></div>}
        <div ref={dockRef} className="play-yt-dock" aria-hidden={!mobileDocked} />
        <div className="bottom">{layout === 'desktop' ? <DesktopPlayerBar /> : <><MiniPlayer /><TabBar /></>}</div>
        <div ref={sheetRef} className={`sheet ${panelVisible ? 'open' : ''}`} aria-hidden={!panelVisible}>{panelVisible && (desk && fit < 1 ? <div style={{ position: 'relative', width: 440, height: vh / fit, transform: `scale(${fit})`, transformOrigin: '0 0' }}><DesktopNowPlaying Fallback={NowPlaying} /></div> : desk ? <DesktopNowPlaying Fallback={NowPlaying} /> : <NowPlaying />)}{panelVisible && showNotice && <div className="play-notice" style={{ bottom: 'auto', top: 80 }} role="alert">{notice}</div>}</div>
      </div>
      {/* YouTube's official player: one persistent iframe, always visible while a YouTube song is current, never covered. */}
      <div ref={wrapRef} id="velora-yt-wrap" aria-label="YouTube player"><div id="velora-yt" /></div>
      {nav.menu && <TrackMenu id={nav.menu} />}
      {nav.overlay === 'appearance' && <AppearanceOverlay />}
      {nav.overlay === 'studio' && <StudioOverlay />}
      {toast && <div className="play-toast" role="status">{toast}</div>}
    </div>
  </PhoneContext.Provider>
})
