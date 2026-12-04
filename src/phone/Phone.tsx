// A live VELORA in a device frame. Every preview on the site is this component: the hero, the
// galleries' thumbnails (`still`), the Playground and both sides of Comparison mode.
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { PhoneContext, type PhoneCtx, type PlayerPane, type Screen } from './context'
import { AppHeader, MiniPlayer, StatusBar, TabBar } from './parts'
import { HOME_LAYOUTS } from './home'
import { NowPlaying } from './player'
import { Explore, LibraryScreen, Profile, Radio, Search, Settings } from './screens'
import { type Appearance, applyPack, resolveTheme, setAppearance, useAppearance } from '../engine/appearance'
import { backgroundLayer } from '../engine/backgrounds'
import { rgba, toHex } from '../engine/color'
import { HOME_STYLES, PACKS, THEMES } from '../engine/definitions'
import { Icon } from './Icon'
import { usePlayer } from '../engine/player'

const W = 390, H = 844

export type PhoneProps = {
  /** Parts of the look that differ from the shared one (Comparison mode, gallery tiles). */
  override?: Partial<Appearance>
  width?: number
  screen?: Screen
  player?: boolean
  pane?: PlayerPane
  still?: boolean
  /** Draw the device around the screen. */
  frame?: boolean
  /** Crop to the top of the screen (gallery tiles). */
  crop?: number
  label?: string
  /** Outside navigation: each new `n` moves the phone to this screen or player pane. */
  nav?: { screen: Screen; player: boolean; pane: PlayerPane; n: number }
}

export const Phone = memo(function Phone({ override, width = 360, screen: initialScreen = 'home', player: initialPlayer = false, pane: initialPane = 'player',
  still = false, frame = true, crop, label, nav }: PhoneProps) {
  const shared = useAppearance()
  const a = useMemo(() => (override ? { ...shared, ...override } : shared), [shared, override])
  const [screen, setScreen] = useState<Screen>(initialScreen)
  const [playerOpen, setPlayerOpen] = useState(initialPlayer)
  const [pane, setPane] = useState<PlayerPane>(initialPane)
  const [menu, setMenu] = useState(false)
  const [sheet, setSheet] = useState(false)
  useEffect(() => {
    if (!nav) return
    setScreen(nav.screen); setPlayerOpen(nav.player); setPane(nav.pane); setMenu(false)
  }, [nav])

  const go = useCallback((s: Screen) => { setScreen(s); setPlayerOpen(false) }, [])
  const openPlayer = useCallback((p: PlayerPane = 'player') => { setPane(p); setPlayerOpen(true) }, [])
  const closePlayer = useCallback(() => { setPlayerOpen(false); setMenu(false) }, [])

  const tr = useNowTrackId(still)
  const r = useMemo(() => resolveTheme(a, tr), [a, tr])
  const ctx: PhoneCtx = { a, r, still, screen, go, playerOpen, pane, openPlayer, closePlayer, setPane, menu, setMenu }

  const bezel = frame ? 13 : 0
  const scale = width / (W + bezel * 2)
  const fullH = (crop ?? H) + bezel * 2

  // Pause the record and other motion while the phone is off screen.
  const host = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    if (still || !host.current) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting))
    io.observe(host.current)
    return () => io.disconnect()
  }, [still])

  const layer = backgroundLayer(a.background, r.accent, r.canvasFill, r.dark, a.bgIntensity, a.bgBrightness, tr)
  const vars = {
    '--canvas': a.background === 'pureBlack' ? '#000' : toHex(r.canvas), '--elevated': toHex(r.elevated), '--accent': toHex(r.accent),
    '--text': r.text, '--text2': r.text2, '--text3': r.text3, '--hairline': r.hairline, '--card': r.card, '--glass': r.glass,
    '--radius': `${r.radius}px`, '--accent-soft': rgba(r.accent, 0.18),
    colorScheme: r.dark ? 'dark' : 'light',
  } as CSSProperties
  const Home = HOME_LAYOUTS[a.home]
  const content = (() => {
    switch (screen) {
      case 'home': return <><AppHeader onPalette={() => setSheet(true)} /><Home /></>
      case 'explore': return <Explore />
      case 'search': return <Search />
      case 'library': return <LibraryScreen />
      case 'radio': return <Radio />
      case 'profile': return <Profile />
      case 'settings': return <Settings />
    }
  })()
  const cinematicTop = screen === 'home' && a.home === 'cinematic'

  return (
    <PhoneContext.Provider value={ctx}>
      <div ref={host} className={`phone-host${visible ? '' : ' offscreen'}`} style={{ width, height: fullH * scale }} aria-label={label} role={label ? 'group' : undefined}>
        <div className={`device ${a.platform}${frame ? '' : ' bare'}`} style={{ width: W + bezel * 2, height: fullH, transform: `scale(${scale})`, padding: bezel }}>
          <div className={`screen ${a.platform}`} style={{ ...vars, height: crop ?? H, fontFamily: a.platform === 'android' ? 'var(--android-font)' : 'var(--ios-font)' }}
            inert={still || undefined}>
            <div className="canvas" style={{ background: layer?.base ?? r.canvasFill }} />
            {layer && layer.image !== 'none' && <div className="canvas" style={{ backgroundImage: layer.image, backgroundSize: 'cover', opacity: layer.opacity, filter: layer.filter }} />}
            <div className={`content vscroll ${still ? 'still' : ''}`} key={screen + a.home} style={{ paddingTop: cinematicTop ? 0 : a.platform === 'ios' ? 54 : 40 }}>
              <div style={{ position: 'relative', isolation: 'isolate', paddingTop: cinematicTop ? 110 : 0 }}>{content}</div>
              <div style={{ height: 190 }} />
            </div>
            <div className="statusbar-wrap" style={{ background: cinematicTop ? 'transparent' : `linear-gradient(${a.background === 'pureBlack' ? '#000' : toHex(r.canvas)}, transparent)` }}><StatusBar light={cinematicTop} /></div>
            {!crop && <div className="bottom">
              <MiniPlayer />
              <TabBar />
            </div>}
            {a.platform === 'ios' ? <div className="island" /> : <div className="punch" />}
            {a.platform === 'android' && !crop && <div className="gesture" />}
            {sheet && <AppearanceSheet onClose={() => setSheet(false)} />}
            <div className={`sheet ${playerOpen ? 'open' : ''}`} aria-hidden={!playerOpen}>{playerOpen && <NowPlaying />}</div>
            {a.platform === 'ios' && !crop && <div className="home-indicator" style={{ background: playerOpen || r.dark ? '#fff' : '#000' }} />}
          </div>
        </div>
      </div>
    </PhoneContext.Provider>
  )
})

/** The current song's id, or the fixed one thumbnails draw. */
function useNowTrackId(still: boolean) {
  const id = usePlayer((s) => s.queue[s.index])
  return still ? 't1' : id
}

/** The Home palette's sheet: Experience Packs first, then the parts, as on iOS. */
function AppearanceSheet({ onClose }: { onClose: () => void }) {
  const a = useAppearance()
  return <div style={{ position: 'absolute', inset: 0, zIndex: 9, background: 'rgba(0,0,0,.45)' }} onClick={onClose}>
    <div className="vscroll sheet-in" onClick={(e) => e.stopPropagation()} style={{ position: 'absolute', inset: '60px 0 0 0', borderRadius: '34px 34px 0 0', padding: '14px 18px 30px', overflowY: 'auto',
      background: 'color-mix(in srgb, var(--elevated) 94%, transparent)', backdropFilter: 'blur(30px)', color: 'var(--text)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ width: 60 }} /><div style={{ fontSize: 17, fontWeight: 700 }}>Appearance</div>
        <button className="pbtn" onClick={onClose} style={{ width: 60, height: 34, borderRadius: 99, background: 'var(--card)', color: 'var(--accent)', fontWeight: 700 }}>Done</button>
      </div>
      <div style={{ fontSize: 15, fontWeight: 700, margin: '16px 0 8px' }}>Experience Packs</div>
      <div className="hscroll" style={{ display: 'flex', gap: 10, overflowX: 'auto', margin: '0 -18px', padding: '0 18px' }}>
        {PACKS.map((p) => {
          const r = resolveTheme({ ...a, theme: p.theme, background: p.background }, 't1')
          return <button key={p.id} className="pbtn" onClick={() => applyPack(p.id)} style={{ flex: 'none', width: 104, textAlign: 'left' }}>
            <div style={{ height: 70, borderRadius: 14, background: r.canvasFill, border: a.pack === p.id ? '2px solid var(--accent)' : `1px solid ${r.hairline}`, position: 'relative', overflow: 'hidden' }}>
              <span style={{ position: 'absolute', left: 8, bottom: 8, width: 18, height: 18, borderRadius: 99, background: toHex(r.accent) }} />
              {p.id === 'essential' && <span style={{ position: 'absolute', right: 6, top: 6, fontSize: 8.5, fontWeight: 700, padding: '2px 5px', borderRadius: 99, background: 'var(--accent)', color: '#111' }}>Recommended</span>}
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, marginTop: 5 }}>{p.title}</div>
          </button>
        })}
      </div>
      <div style={{ fontSize: 15, fontWeight: 700, margin: '18px 0 8px' }}>Theme</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{THEMES.map((t) => <button key={t.id} className="pbtn" onClick={() => setAppearance({ theme: t.id })}
        style={{ padding: '6px 10px', borderRadius: 99, fontSize: 12, fontWeight: 600, background: a.theme === t.id ? 'var(--accent)' : 'var(--card)', color: a.theme === t.id ? '#111' : 'var(--text)' }}>{t.title}</button>)}</div>
      <div style={{ fontSize: 15, fontWeight: 700, margin: '18px 0 8px' }}>Home</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{HOME_STYLES.map((t) => <button key={t.id} className="pbtn" onClick={() => setAppearance({ home: t.id })}
        style={{ padding: '6px 10px', borderRadius: 99, fontSize: 12, fontWeight: 600, background: a.home === t.id ? 'var(--accent)' : 'var(--card)', color: a.home === t.id ? '#111' : 'var(--text)' }}>{t.title}</button>)}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 18, fontSize: 12, color: 'var(--text2)' }}><Icon name="sparkles" size={14} /> Every part is in the panel beside the phone.</div>
    </div>
  </div>
}
