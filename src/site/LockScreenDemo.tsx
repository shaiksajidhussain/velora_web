// Lock Screen Studio, in the browser. The artwork is composed by a canvas port of the apps'
// composer (iOS LockScreenArtworkComposer, Android LockScreenArtwork), so the picture is the one the
// phone would hand the system. Everything around it — the clock, the frame, where and how big the
// artwork sits — is a mock-up of what iOS and Android draw themselves, and is labelled as such.
import { useEffect, useRef } from 'react'
import { type LockScreenStyle, LOCK_SCREEN_STYLES, setAppearance, useAppearance } from '../engine/appearance'
import { Segmented } from './AppearancePanel'

/** The sample cover: diagonal colour bands and a sun, the same one the apps preview with. */
function sampleCover(side: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = side
  const g = c.getContext('2d')!
  const grad = g.createLinearGradient(0, 0, side, side)
  grad.addColorStop(0, '#fa6b52'); grad.addColorStop(0.55, '#6b299e'); grad.addColorStop(1, '#0f1a4d')
  g.fillStyle = grad; g.fillRect(0, 0, side, side)
  g.fillStyle = '#ffdb80'; g.beginPath(); g.arc(side / 2, side * 0.38, side * 0.2, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#0d0f29'; g.fillRect(0, side * 0.62, side, side * 0.38)
  return c
}

type RGB = [number, number, number]
function dominant(cover: HTMLCanvasElement): { top: RGB; bottom: RGB; average: RGB } {
  const n = 8, c = document.createElement('canvas')
  c.width = c.height = n
  const g = c.getContext('2d')!
  g.drawImage(cover, 0, 0, n, n)
  const d = g.getImageData(0, 0, n, n).data
  const mean = (y0: number, y1: number): RGB => {
    let r = 0, gg = 0, b = 0, k = 0
    for (let y = y0; y < y1; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; r += d[i]; gg += d[i + 1]; b += d[i + 2]; k++ }
    return [r / k, gg / k, b / k]
  }
  return { top: mean(0, n / 2), bottom: mean(n / 2, n), average: mean(0, n) }
}
const css = ([r, g, b]: RGB) => `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`
const muted = ([r, g, b]: RGB): RGB => { const grey = (r + g + b) / 3; const m = (v: number) => (v * 0.45 + grey * 0.55) * 0.55; return [m(r), m(g), m(b)] }

function drawFill(g: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height), iw = img.width * s, ih = img.height * s
  g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
}
function card(g: CanvasRenderingContext2D, img: HTMLCanvasElement, side: number, size: number, corner: number, shadow: boolean) {
  const x = (size - side) / 2, y = (size - side) / 2
  g.save()
  if (shadow) { g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = side * 0.08; g.shadowOffsetY = side * 0.03; g.fillStyle = '#000'; g.beginPath(); g.roundRect(x, y, side, side, corner); g.fill() }
  g.restore(); g.save()
  g.beginPath(); g.roundRect(x, y, side, side, corner); g.clip()
  drawFill(g, img, x, y, side, side)
  g.restore()
}

/** The composer: the square picture the app hands the system for `style`. */
export function composeLockArtwork(cover: HTMLCanvasElement, style: LockScreenStyle, size: number): HTMLCanvasElement {
  const out = document.createElement('canvas')
  out.width = out.height = size
  const g = out.getContext('2d')!
  const col = dominant(cover)
  switch (style) {
    case 'originalArtwork': drawFill(g, cover, 0, 0, size, size); break
    case 'fullScreen': {
      g.save(); g.filter = `blur(${size * 0.05}px)`; drawFill(g, cover, -size * 0.1, -size * 0.1, size * 1.2, size * 1.2); g.restore()
      const layer = document.createElement('canvas'); layer.width = layer.height = size
      const l = layer.getContext('2d')!
      drawFill(l, cover, 0, 0, size, size)
      const fade = l.createLinearGradient(0, size * 0.58, 0, size * 0.98)
      fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)')
      l.globalCompositeOperation = 'destination-in'; l.fillStyle = fade; l.fillRect(0, 0, size, size)
      g.drawImage(layer, 0, 0)
      const shade = g.createLinearGradient(0, size * 0.5, 0, size)
      shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.28)')
      g.fillStyle = shade; g.fillRect(0, 0, size, size)
      break
    }
    case 'cinematic': {
      g.fillStyle = '#000'; g.fillRect(0, 0, size, size)
      const band = size / 2.39 * 1.25
      g.save(); g.beginPath(); g.rect(0, (size - band) / 2, size, band); g.clip(); drawFill(g, cover, 0, (size - band) / 2, size, band); g.restore()
      const v = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * 0.72)
      v.addColorStop(0.55, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)')
      g.fillStyle = v; g.fillRect(0, 0, size, size)
      break
    }
    case 'pureOLED': g.fillStyle = '#000'; g.fillRect(0, 0, size, size); card(g, cover, size * 0.72, size, size * 0.04, false); break
    case 'vinyl': {
      g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, size, size)
      const c = size / 2, R = size * 0.44
      g.fillStyle = '#121212'; g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.fill()
      g.lineWidth = Math.max(1, R * 0.004)
      for (let r = R * 0.97, light = false; r > R * 0.42; r -= R * 0.018, light = !light) { g.strokeStyle = light ? '#292929' : '#1a1a1a'; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke() }
      const L = R * 0.4
      g.save(); g.beginPath(); g.arc(c, c, L, 0, Math.PI * 2); g.clip(); drawFill(g, cover, c - L, c - L, L * 2, L * 2); g.restore()
      g.fillStyle = '#0a0a0a'; g.beginPath(); g.arc(c, c, R * 0.025, 0, Math.PI * 2); g.fill()
      break
    }
    case 'gradient': {
      const gr = g.createLinearGradient(0, 0, size, size)
      gr.addColorStop(0, css(col.top)); gr.addColorStop(1, css(col.bottom))
      g.fillStyle = gr; g.fillRect(0, 0, size, size)
      card(g, cover, size * 0.64, size, size * 0.035, true)
      break
    }
    case 'artworkAdaptive':
      g.save(); g.filter = `blur(${size * 0.06}px)`; drawFill(g, cover, -size * 0.1, -size * 0.1, size * 1.2, size * 1.2); g.restore()
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, size, size)
      card(g, cover, size * 0.8, size, size * 0.03, true)
      break
    case 'minimal': g.fillStyle = css(muted(col.average)); g.fillRect(0, 0, size, size); card(g, cover, size * 0.5, size, size * 0.02, false); break
  }
  return out
}

function Artwork({ style, size, radius }: { style: LockScreenStyle; size: number; radius: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const px = Math.round(size * (window.devicePixelRatio || 1))
    const art = composeLockArtwork(sampleCover(480), style, px)
    el.width = el.height = px
    el.getContext('2d')!.drawImage(art, 0, 0)
  }, [style, size])
  return <canvas ref={ref} style={{ width: size, height: size, borderRadius: radius, display: 'block' }} aria-hidden />
}

/** A dashed outline and a tag on what the system draws, not VELORA. */
const System = ({ children, tag = 'Drawn by the system' }: { children: React.ReactNode; tag?: string }) =>
  <div style={{ position: 'relative', outline: '1px dashed rgba(255,255,255,.45)', outlineOffset: 3, borderRadius: 10 }}>
    {children}
    <span style={{ position: 'absolute', top: -9, right: 6, fontSize: 9, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', background: '#333', color: '#ddd', padding: '1px 5px', borderRadius: 4 }}>{tag}</span>
  </div>

/** iOS's full-screen lock-screen artwork: the picture from the top edge, the system's blur below it. */
function IOSFullScreen({ style }: { style: LockScreenStyle }) {
  return <div style={{ width: 230, height: 470, borderRadius: 36, overflow: 'hidden', position: 'relative', background: '#111', boxShadow: '0 20px 50px rgba(0,0,0,.4)' }}>
    <div style={{ position: 'absolute', inset: -30, filter: 'blur(28px)', transform: 'translateY(120px) scale(1.2)' }}><Artwork style={style} size={290} radius={0} /></div>
    <div style={{ position: 'absolute', top: 0, left: 0, WebkitMaskImage: 'linear-gradient(#000 88%, transparent)', maskImage: 'linear-gradient(#000 88%, transparent)' }}><Artwork style={style} size={230} radius={0} /></div>
    <span style={{ position: 'absolute', top: 200, left: 0, right: 0, textAlign: 'center', fontSize: 9, fontWeight: 700, color: 'var(--site-accent)', letterSpacing: '.08em', textTransform: 'uppercase' }}>VELORA's picture</span>
    <div style={{ position: 'relative', display: 'grid', justifyItems: 'center', paddingTop: 26 }}>
      <System tag="System clock"><div style={{ color: 'rgba(255,255,255,.92)', fontSize: 54, fontWeight: 600, lineHeight: 1, padding: '2px 8px', textShadow: '0 2px 10px rgba(0,0,0,.3)' }}>9:41</div></System>
    </div>
    <div style={{ position: 'absolute', left: 20, right: 20, bottom: 40 }}><System tag="System controls">
      <div style={{ padding: '8px 10px', color: '#fff' }}>
        <div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,.35)' }} />
        <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: 10, fontSize: 18 }}><span>⏮</span><span>⏸</span><span>⏭</span></div>
      </div>
    </System></div>
  </div>
}

function IOSLock({ style }: { style: LockScreenStyle }) {
  if (style === 'fullScreen') return <IOSFullScreen style={style} />
  return <div style={{ width: 230, height: 470, borderRadius: 36, overflow: 'hidden', position: 'relative', background: '#111', boxShadow: '0 20px 50px rgba(0,0,0,.4)' }}>
    {/* iOS blurs and tints behind the artwork itself; a stand-in for that. */}
    <div style={{ position: 'absolute', inset: -30, filter: 'blur(26px) saturate(1.2)', opacity: 0.75 }}><Artwork style={style} size={290} radius={0} /></div>
    <div style={{ position: 'relative', display: 'grid', justifyItems: 'center', gap: 16, paddingTop: 26 }}>
      <System tag="System clock"><div style={{ color: 'rgba(255,255,255,.92)', fontSize: 54, fontWeight: 600, lineHeight: 1, padding: '2px 8px' }}>9:41</div></System>
      <div style={{ position: 'relative' }}>
        <Artwork style={style} size={180} radius={12} />
        <span style={{ position: 'absolute', bottom: -18, left: 0, right: 0, textAlign: 'center', fontSize: 9, fontWeight: 700, color: 'var(--site-accent)', letterSpacing: '.08em', textTransform: 'uppercase' }}>VELORA's picture</span>
      </div>
      <div style={{ marginTop: 14, width: 190 }}><System tag="System controls">
        <div style={{ padding: '8px 10px', color: '#fff' }}>
          <div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,.35)' }} />
          <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: 10, fontSize: 18 }}><span>⏮</span><span>⏸</span><span>⏭</span></div>
        </div>
      </System></div>
    </div>
  </div>
}

function AndroidCard({ style }: { style: LockScreenStyle }) {
  return <div style={{ width: 300, borderRadius: 30, padding: '28px 16px', background: '#1b1b1f', boxShadow: '0 20px 50px rgba(0,0,0,.4)' }}>
    <div style={{ color: '#e6e1e5', fontSize: 46, fontWeight: 400, textAlign: 'center', marginBottom: 30 }}>9:41</div>
    <System tag="System media card">
      {/* Android 13+ draws the artwork as the card's background, with Material You tinting. */}
      <div style={{ position: 'relative', height: 150, borderRadius: 22, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}><Artwork style={style} size={300} radius={0} /></div>
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(0,0,0,.65), rgba(0,0,0,.15))' }} />
        <div style={{ position: 'absolute', left: 16, top: 46, color: '#fff' }}>
          <div style={{ fontWeight: 600 }}>Golden Hour</div><div style={{ opacity: 0.75, fontSize: 13 }}>VELORA</div>
        </div>
        <div style={{ position: 'absolute', right: 16, top: 46, width: 46, height: 34, borderRadius: 17, background: '#ffb547', display: 'grid', placeItems: 'center', color: '#1a1206' }}>▶</div>
        <div style={{ position: 'absolute', left: 16, right: 16, bottom: 14, display: 'flex', alignItems: 'center', gap: 10, color: '#fff', fontSize: 13 }}>
          <span>⏮</span><div style={{ flex: 1, height: 3, background: 'rgba(255,255,255,.5)', borderRadius: 2 }} /><span>⏭</span>
        </div>
      </div>
    </System>
  </div>
}

export function LockScreenDemo() {
  const a = useAppearance()
  const look = LOCK_SCREEN_STYLES.find((s) => s.id === a.lockScreen)!
  return <section className="panel" style={{ padding: 22, marginTop: 30 }} aria-labelledby="lock-demo">
    <div className="eyebrow">Lock Screen Studio</div>
    <h2 id="lock-demo" className="h3" style={{ margin: '6px 0 6px' }}>The cover on the lock screen</h2>
    <p className="muted" style={{ margin: 0, maxWidth: 720 }}>
      The artwork here is composed exactly as the apps compose it. Everything with a dashed outline is a mock-up of what iOS or Android
      draws by itself: VELORA can only supply the picture, not the layout, the size, the colours or the controls around it.
    </p>
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', marginTop: 16 }}>
      <Segmented label="Platform" options={[{ id: 'ios', title: 'iOS' }, { id: 'android', title: 'Android' }]} value={a.platform} onPick={(platform) => setAppearance({ platform })} />
    </div>
    <div className="chips" role="group" aria-label="Lock screen looks" style={{ marginTop: 12 }}>
      {LOCK_SCREEN_STYLES.map((s) => <button key={s.id} className="chip" aria-pressed={a.lockScreen === s.id} onClick={() => setAppearance({ lockScreen: s.id })}>{s.title}</button>)}
    </div>
    <p className="note" style={{ marginTop: 8 }}>{look.summary}</p>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 24, alignItems: 'center', marginTop: 18 }}>
      <div style={{ display: 'grid', justifyItems: 'center' }}>{a.platform === 'ios' ? <IOSLock style={a.lockScreen} /> : <AndroidCard style={a.lockScreen} />}</div>
      <div>
        <h3 style={{ fontSize: 15, margin: '0 0 8px' }}>What depends on the system</h3>
        {a.platform === 'ios'
          ? <ul className="muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6, fontSize: 14 }}>
              <li>iOS decides the artwork's size and crop, the blur behind it, the clock and the controls. It may show the cover small.</li>
              <li>Animated covers (iOS 26 and later): a track's Canvas clip can play as a square or 3:4 cover on phones that support it. It replaces the look while it plays. Held back in Low Power Mode and with Reduce Motion. The browser can't show this.</li>
              <li>Full screen is iOS's own mode for a large cover: on the lock screen, tap the artwork to switch between full screen and the small card. VELORA sends a 1200 px cover so iOS can offer it.</li>
              <li>Low Power Mode shows the plain cover. A look is composed once per track and kept.</li>
            </ul>
          : <ul className="muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6, fontSize: 14 }}>
              <li>Since Android 11 the lock screen shows a media card, not full-screen artwork. Its layout, Material You colours and controls are the system's.</li>
              <li>Android has no full-screen lock-screen artwork for apps: Full Screen shows inside the media card, as above.</li>
              <li>How large the artwork shows, and whether it shows at all, varies by Android version and phone maker. The card above follows Android 13 and later.</li>
              <li>Battery Saver shows the plain cover. There are no animated covers: Android's media session doesn't carry them.</li>
            </ul>}
        <p className="note" style={{ marginTop: 12 }}>Saved with the rest of the look, and carried in exported Experience Packs.</p>
      </div>
    </div>
  </section>
}
