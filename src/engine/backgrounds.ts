// BackgroundEngine.swift on the web: still backgrounds, each drawn once as an SVG image and
// cached, so an idle page costs nothing. Same shapes, same constants as the native Canvas code.
import type { AppBackground } from './definitions'
import { SOFT_COLORS } from './definitions'
import { type RGB, fromHex, hueShift, parseHex, rgba, scaled } from './color'
import { trackById } from '../demo/content'
import { DARK_ART, GLOW_HEX, backgroundSize, cornerGlow, darkArt, isDarkArt, isGlow } from './backgroundsMore'

const W = 390, H = 844
const cache = new Map<string, string>()
const url = (svg: string) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`

function silk(colors: RGB[], dark: boolean) {
  let paths = ''
  const threads = 46
  for (let i = 0; i < threads; i++) {
    const f = i / threads
    const y0 = H * (0.15 + f * 0.7)
    let d = `M-10 ${y0.toFixed(1)}`
    for (let x = -10; x <= W + 10; x += 7) {
      const fold = Math.sin(x / 120 + 3.6 + f * 3.2) * 60 + Math.sin(x / 53 - 5.4 + f * 6) * 14
      d += ` L${x} ${(y0 + fold * (0.6 + f)).toFixed(1)}`
    }
    const sheen = 0.5 + 0.5 * Math.sin(f * 9 - 10)
    paths += `<path d="${d}" fill="none" stroke="${rgba(colors[i % colors.length], (dark ? 0.08 : 0.12) + 0.22 * sheen)}" stroke-width="1.6"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><filter id="b"><feGaussianBlur stdDeviation="1.2"/></filter><g filter="url(#b)">${paths}</g></svg>`
}

function metal(tint: RGB, dark: boolean) {
  const g = (w: number) => `rgb(${Math.round(w * 255)},${Math.round(w * 255)},${Math.round(w * 255)})`
  const steel = dark ? [0.06, 0.55, 0.12, 0.85, 0.08] : [0.72, 0.98, 0.6, 1, 0.7]
  const stops = steel.map((w, i) => `<stop offset="${i / 4}" stop-color="${g(w)}"/>`).join('')
  let bands = ''
  for (let band = 0; band < 7; band++) {
    const base = (H * (band + 0.5)) / 7, phase = band * 1.7 + 4
    let d = `M-20 ${base.toFixed(1)}`
    for (let x = -20; x <= W + 20; x += 8) d += ` L${x} ${(base + Math.sin(x / 90 + phase) * 34 + Math.sin(x / 37 - phase * 1.3) * 9).toFixed(1)}`
    const c = band % 2 === 0 ? (dark ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.6)') : dark ? 'rgba(0,0,0,.5)' : 'rgba(0,0,0,.12)'
    bands += `<path d="${d}" fill="none" stroke="${c}" stroke-width="26" stroke-linecap="round"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>
    <linearGradient id="s" gradientUnits="userSpaceOnUse" x1="0" y1="${H * 0.25}" x2="${W}" y2="${H * 0.8}">${stops}</linearGradient>
    <radialGradient id="t" gradientUnits="userSpaceOnUse" cx="${W * 0.7}" cy="${H * 0.3}" r="${W}"><stop offset="0" stop-color="${rgba(tint, 0.28)}"/><stop offset="1" stop-color="${rgba(tint, 0)}"/></radialGradient>
    <filter id="b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="14"/></filter></defs>
    <g filter="url(#b)"><rect x="-30" y="-30" width="${W + 60}" height="${H + 60}" fill="url(#s)"/>${bands}<rect width="${W}" height="${H}" fill="url(#t)"/></g></svg>`
}

function liquid(tint: RGB, dark: boolean) {
  const hues = [tint, hueShift(tint, 0.05), hueShift(tint, -0.06)]
  const pools: [number, number, number, number][] = [[0.2, 0.18, 0.62, 0], [0.85, 0.32, 0.55, 1], [0.35, 0.62, 0.7, 2], [0.9, 0.82, 0.6, 0], [0.1, 0.95, 0.5, 1]]
  let defs = '', shapes = ''
  pools.forEach(([x, y, r, hue], i) => {
    const cx = W * x, cy = H * y, rad = W * r
    defs += `<radialGradient id="p${i}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${rad}"><stop offset="0" stop-color="${rgba(hues[hue], dark ? 0.85 : 0.6)}"/><stop offset="1" stop-color="${rgba(hues[hue], 0)}"/></radialGradient>`
    shapes += `<ellipse cx="${cx}" cy="${cy}" rx="${rad}" ry="${rad * 0.8}" fill="url(#p${i})"/>`
    const gx = cx - rad * 0.3, gy = cy - rad * 0.3
    defs += `<radialGradient id="g${i}" gradientUnits="userSpaceOnUse" cx="${gx}" cy="${gy}" r="${rad * 0.22}"><stop offset="0" stop-color="rgba(255,255,255,${dark ? 0.22 : 0.45})"/><stop offset="1" stop-color="rgba(255,255,255,0)"/></radialGradient>`
    shapes += `<ellipse cx="${gx}" cy="${gy}" rx="${rad * 0.22}" ry="${rad * 0.14}" fill="url(#g${i})"/>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>${defs}<filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="28"/></filter></defs><g filter="url(#b)">${shapes}</g></svg>`
}

const parseHexNum = (h: string): number | undefined => { const m = /^#?([0-9a-f]{6})/i.exec(h.trim()); return m ? parseInt(m[1], 16) : undefined }

export type BackgroundLayer = { image: string; opacity: number; filter: string; base: string }

/**
 * The layer drawn over the canvas: a CSS background image, its opacity (BackgroundCanvas.layerOpacity)
 * and the brightness tuning. `null` for Theme Default.
 */
export function backgroundLayer(bg: AppBackground, accent: RGB, canvas: string, dark: boolean, intensity: number,
  brightness: number, trackId: string): BackgroundLayer | null {
  if (bg === 'themeCanvas') return null
  if (bg === 'pureBlack') return { image: 'none', opacity: 1, filter: 'none', base: '#000' }
  // The glows sit on black and the dark pictures on their own base colour: both pin the app dark and take the slider as 0.25 + 0.75 × intensity.
  if (isGlow(bg) || isDarkArt(bg)) {
    const key = ['m', bg, bg === 'artworkGlow' ? trackId : '', backgroundSize()].join('|')
    let image = cache.get(key)
    if (!image) {
      const hex = bg === 'artworkGlow' ? parseHexNum(trackById(trackId).palette.accent) : GLOW_HEX[bg]
      image = url(hex !== undefined ? cornerGlow(hex) : darkArt(bg)); cache.set(key, image)
    }
    return { image, opacity: 0.25 + 0.75 * intensity, filter: 'none', base: isGlow(bg) ? '#000' : rgba(fromHex(DARK_ART[bg]![0])) }
  }
  const layerOpacity = (() => {
    const i = bg === 'liquid' || bg === 'artworkLiquid' ? 0.06 + 0.94 * intensity : 0.25 + 0.75 * intensity
    return dark ? i : i * 0.55
  })()
  const filter = `brightness(${1 + (brightness - 1) * (dark ? 0.22 : 0.12)})`
  const key = [bg, accent.r, accent.g, accent.b, dark, trackId].join('|')
  let image = cache.get(key)
  if (!image) {
    switch (bg) {
      case 'silk': image = url(silk([accent, fromHex(0xe9d5ff), fromHex(0xfbcfe8)], dark)); break
      case 'liquidMetal': image = url(metal(accent, dark)); break
      case 'liquid': image = url(liquid(accent, dark)); break
      case 'artworkSilk': case 'artworkLiquid': {
        const p = trackById(trackId).palette
        const tone = parseHex(p.accent)!
        image = url(bg === 'artworkSilk' ? silk([tone, parseHex(p.wash)!, scaled(parseHex(p.bg)!, 1.4, 0.05)], dark) : liquid(tone, dark))
        break
      }
      case 'artworkAdaptive': {
        const p = trackById(trackId).palette
        const c = [parseHex(p.accent)!, parseHex(p.wash)!, scaled(parseHex(p.bg)!, 1.4, 0.05)]
        image = [`radial-gradient(420px circle at 15% 10%, ${rgba(c[0], 0.55)}, transparent)`,
          `radial-gradient(380px circle at 90% 45%, ${rgba(c[1], 0.45)}, transparent)`,
          `radial-gradient(360px circle at 35% 95%, ${rgba(c[2], 0.4)}, transparent)`].join(',')
        break
      }
      default: {
        const hex = SOFT_COLORS[bg as keyof typeof SOFT_COLORS]
        const cs = hex.map((h) => (dark ? scaled(fromHex(h), 0.3) : fromHex(h)))
        image = `radial-gradient(360px circle at 80% 20%, ${rgba(cs[2], 0.9)}, transparent), linear-gradient(135deg, ${cs.map((c) => rgba(c)).join(',')})`
      }
    }
    cache.set(key, image)
  }
  let base = canvas
  if ((bg === 'artworkAdaptive' || bg === 'artworkSilk' || bg === 'artworkLiquid') && dark) base = rgba(scaled(parseHex(trackById(trackId).palette.bg)!, 0.45))
  return { image, opacity: layerOpacity, filter, base }
}
