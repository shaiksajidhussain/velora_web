// The remaining still backgrounds of the iOS app (GlassBackgrounds.swift and the glows of BackgroundEngine.swift), each drawn once as an SVG.
// Same shapes, positions and constants as the native Canvas code; the "random" scatter is the same generator, so a pattern never changes.
import type { AppBackground } from './definitions'
import { fromHex, rgba } from './color'

let W = 390, H = 844
/** The size these pictures are drawn for: a phone by default, the window on a laptop or desktop (so patterns keep their proportions instead of being stretched). */
export function setBackgroundSize(w: number, h: number) { W = Math.max(320, Math.round(w / 100) * 100 || 390); H = Math.max(480, Math.round(h / 100) * 100 || 844) }
export const backgroundSize = () => `${W}x${H}`
const c = (hex: number, a = 1) => rgba(fromHex(hex), a)
const svg = (inner: string, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${inner}</svg>`
const f = (n: number) => n.toFixed(1)

export const DARK_ART: Partial<Record<AppBackground, number[]>> = {
  violetHaze: [0x1E1836, 0x2C4C7E, 0x8A3FAE, 0xA85A88, 0x4A3896], twilightBlur: [0x2E3266, 0x6577D6, 0x8E56A0, 0x4660C4, 0xA0648C],
  liquidViolet: [0x140A26, 0x7C3AED, 0xC026D3, 0x4F46E5], liquidOcean: [0x04111F, 0x0EA5E9, 0x14B8A6, 0x2563EB], liquidSunset: [0x1C0A14, 0xF97316, 0xDB2777, 0x7C3AED],
  midnight: [0x060914, 0x17265E, 0x3B5BDB], deepPurple: [0x0D0618, 0x3C1766, 0x9D4EDD], sunset: [0x170B26, 0x6B234A, 0xC2562E], forest: [0x040D08, 0x123D2A, 0x2F9E6B],
  starfield: [0x05060F, 0x1B1F4A, 0x4C2A6E], waves: [0x0A0D22, 0x2742A8, 0x6D3FC4, 0x2A8FB8], grain: [0x121016, 0x3A2F4D, 0x5B4A5E], bokeh: [0x100B1E, 0xF472B6, 0x818CF8, 0xFBBF24, 0x22D3EE],
  contour: [0x061417, 0x2DD4BF, 0x38BDF8], retroGrid: [0x0E0620, 0xFF8A3D, 0xFF2E93, 0x7C4DFF], vinylRings: [0x0B0B10, 0xC084FC, 0x60A5FA], constellation: [0x070A18, 0x93C5FD, 0x6D28D9],
  sakura: [0x1E0E1C, 0xFBB6CE, 0xF472B6, 0x6B2150], honeycomb: [0x120D06, 0xF59E0B, 0x92400E], rain: [0x07111C, 0x7DB9E8, 0x1E3A5F],
}
export const GLOW_HEX: Partial<Record<AppBackground, number>> = { crimsonGlow: 0xB02E32, violetGlow: 0x6D3BD1, oceanGlow: 0x1F6FC4, emeraldGlow: 0x138A5E, amberGlow: 0xB87414 }
export const isGlow = (b: AppBackground) => b in GLOW_HEX || b === 'artworkGlow'
export const isDarkArt = (b: AppBackground) => b in DARK_ART

/** The generator the iOS patterns use (64-bit LCG), so the scatter matches. */
function scatter(seed: number) {
  let s = BigInt(seed); const M = (1n << 64n) - 1n
  return () => { s = (s * 6364136223846793005n + 1442695040888963407n) & M; return Number(s >> 33n) / 2147483648 }
}
const radial = (id: string, cx: number, cy: number, r: number, color: string) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="rgba(0,0,0,0)"/></radialGradient>`
let gid = 0
/** A soft light of one colour, filling the canvas from a point. */
function glowRect(color: string, x: number, y: number, reach: number) { const id = 'g' + gid++; return { defs: radial(id, W * x, H * y, W * reach, color), el: `<rect width="${W}" height="${H}" fill="url(#${id})"/>` } }
const blur = (id: string, sd: number) => `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${f(sd)}"/></filter>`

/** The corner lights: one off the upper right and one off the bottom. */
export function cornerGlow(hex: number) {
  const a = glowRect(c(hex, 0.9), 1.05, 0.12, 0.95), b = glowRect(c(hex, 0.68), 0.8, 1.05, 0.9)
  return svg(a.el + b.el, a.defs + b.defs)
}

function pools(colors: number[], rim: boolean) {
  const spec: [number, number, number, number, number][] = [[0.92, 0.1, 0.46, 0.4, 0], [0.02, 0.38, 0.4, 2.1, 1], [0.86, 0.66, 0.36, 3.9, 2], [0.2, 0.94, 0.52, 5.2, 0]]
  let defs = '', els = ''
  spec.forEach(([x, y, r, turn, col], i) => {
    const cx = W * x, cy = H * y, rad = W * r
    let d = ''
    for (let s = 0; s <= 72; s++) { const a = s / 72 * 2 * Math.PI, k = 1 + 0.16 * Math.sin(a * 2 + turn) + 0.08 * Math.sin(a * 3 - turn * 1.7); d += (s ? 'L' : 'M') + f(cx + Math.cos(a) * rad * k) + ' ' + f(cy + Math.sin(a) * rad * k) }
    d += 'Z'
    const t = colors[col % colors.length], id = `p${rim ? 'r' : 'f'}${i}`
    defs += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(cx - rad)}" y1="${f(cy - rad)}" x2="${f(cx + rad)}" y2="${f(cy + rad)}"><stop offset="0" stop-color="${c(t)}"/><stop offset=".5" stop-color="${c(t, 0.55)}"/><stop offset="1" stop-color="${c(t, 0.15)}"/></linearGradient>`
    els += `<path d="${d}" fill="url(#${id})"/>`
    if (rim) {
      defs += `<linearGradient id="${id}s" gradientUnits="userSpaceOnUse" x1="${f(cx - rad)}" y1="${f(cy - rad)}" x2="${f(cx + rad)}" y2="${f(cy + rad)}"><stop offset="0" stop-color="rgba(255,255,255,.65)"/><stop offset=".5" stop-color="rgba(255,255,255,0)"/><stop offset="1" stop-color="rgba(255,255,255,.2)"/></linearGradient>`
      els += `<path d="${d}" fill="none" stroke="url(#${id}s)" stroke-width="${f(Math.max(1, W * 0.005))}"/>`
    }
  })
  return { defs, els }
}

export function darkArt(bg: AppBackground): string {
  const all = DARK_ART[bg]!, base = all[0], L = all.slice(1)
  const col = (i: number, a = 1) => c(L[i % L.length], a)
  switch (bg) {
    case 'violetHaze': case 'twilightBlur': {
      const shapes: [number, number, number, number, number][] = [[0.25, 0.04, 0.65, 0.16, 0], [0.78, 0.2, 0.4, 0.2, 1], [0.12, 0.4, 0.38, 0.2, 3], [0.58, 0.46, 0.24, 0.24, 2], [0.92, 0.66, 0.5, 0.18, 0], [0.3, 0.8, 0.55, 0.2, 1], [0.8, 0.96, 0.45, 0.14, 2]]
      return svg(`<g filter="url(#b)">${shapes.map(([x, y, rx, ry, k]) => `<ellipse cx="${f(W * x)}" cy="${f(H * y)}" rx="${f(W * rx)}" ry="${f(H * ry)}" fill="${col(k, 0.85)}"/>`).join('')}</g>`, blur('b', W * 0.14))
    }
    case 'liquidViolet': case 'liquidOcean': case 'liquidSunset': {
      const a = pools(L.map((x) => x), false), b = pools(L.map((x) => x), true)
      return svg(`<g filter="url(#b1)" opacity=".8">${a.els}</g><g filter="url(#b2)" opacity=".75">${b.els}</g>`, a.defs + b.defs + blur('b1', W * 0.12) + blur('b2', W * 0.006))
    }
    case 'starfield': {
      const g1 = glowRect(col(0, 0.75), 0.8, 0.18, 0.9), g2 = glowRect(col(1, 0.75), 0.15, 0.7, 0.9)
      const r = scatter(7); let stars = '', halo = '', defs = ''; const count = Math.min(260, Math.floor(W * H / 1300))
      for (let i = 0; i < count; i++) {
        const x = r() * W, y = r() * H, rad = 0.4 + Math.pow(r(), 3) * 1.5, al = 0.25 + r() * 0.65
        stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${rad.toFixed(2)}" fill="rgba(255,255,255,${al.toFixed(2)})"/>`
        if (i % 37 === 0) { defs += radial('h' + i, x, y, 7, 'rgba(255,255,255,.35)'); halo += `<circle cx="${f(x)}" cy="${f(y)}" r="7" fill="url(#h${i})"/>` }
      }
      return svg(g1.el + g2.el + stars + halo, g1.defs + g2.defs + defs)
    }
    case 'waves': {
      let defs = '', els = ''
      for (let band = 0; band < 6; band++) {
        const b = H * (0.3 + 0.13 * band); let d = `M0 ${H}`
        for (let s = 0; s <= 60; s++) d += ` L${f(W * s / 60)} ${f(b + Math.sin(s / 60 * 2 * Math.PI * 1.2 + band * 1.4) * H * 0.04)}`
        d += ` L${W} ${H}Z`
        const t = L[band % L.length]
        defs += `<linearGradient id="w${band}" gradientUnits="userSpaceOnUse" x1="0" y1="${f(b - H * 0.04)}" x2="0" y2="${f(b + H * 0.3)}"><stop offset="0" stop-color="${c(t, 0.42)}"/><stop offset="1" stop-color="${c(t, 0.05)}"/></linearGradient>`
        els += `<path d="${d}" fill="url(#w${band})" stroke="rgba(255,255,255,.12)" stroke-width=".8"/>`
      }
      return svg(els, defs)
    }
    case 'grain': {
      const r = scatter(11); let light = '', shade = ''; const n = Math.min(9000, Math.floor(W * H / 36))
      for (let i = 0; i < n; i++) { const p = `M${f(r() * W)} ${f(r() * H)}h1.1v1.1h-1.1z`; if (i % 2 === 0) light += p; else shade += p }
      return svg(`<rect width="${W}" height="${H}" fill="url(#g)"/><path d="${light}" fill="rgba(255,255,255,.16)"/><path d="${shade}" fill="rgba(0,0,0,.35)"/>`,
        `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="${H}"><stop offset="0" stop-color="${col(0)}"/><stop offset=".5" stop-color="rgba(0,0,0,0)"/><stop offset="1" stop-color="${col(1, 0.7)}"/></linearGradient>`)
    }
    case 'bokeh': {
      const layer = (seed: number, count: number, lo: number, hi: number, alpha: number) => { const r = scatter(seed); let o = ''
        for (let i = 0; i < count; i++) { const x = r() * W, y = r() * H, rad = W * (lo + r() * (hi - lo)), t = L[i % L.length]; o += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="${c(t, alpha * (0.4 + r() * 0.6))}" stroke="${c(t, alpha)}" stroke-width="1"/>` } return o }
      return svg(`<g filter="url(#b1)">${layer(3, 14, 0.07, 0.2, 0.4)}</g><g filter="url(#b2)">${layer(19, 22, 0.02, 0.08, 0.38)}</g>`, blur('b1', W * 0.035) + blur('b2', W * 0.005))
    }
    case 'contour': {
      const g1 = glowRect(col(0, 0.22), 0.85, 0.2, 0.9), g2 = glowRect(col(1, 0.18), 0.1, 0.8, 0.9); let rings = ''
      ;[[W * 0.88, H * 0.18], [W * 0.08, H * 0.78]].forEach(([cx, cy], hill) => { for (let ring = 1; ring <= 16; ring++) {
        const rad = W * 0.07 * ring; let d = ''
        for (let s = 0; s <= 90; s++) { const a = s / 90 * 2 * Math.PI, k = 1 + 0.14 * Math.sin(a * 3 + ring * 0.35 + hill * 2) + 0.06 * Math.sin(a * 5 - ring * 0.5); d += (s ? 'L' : 'M') + f(cx + Math.cos(a) * rad * k) + ' ' + f(cy + Math.sin(a) * rad * k) }
        rings += `<path d="${d}Z" fill="none" stroke="${col(hill, Math.max(0.05, 0.4 - ring * 0.02))}" stroke-width="1"/>` } })
      return svg(g1.el + g2.el + rings, g1.defs + g2.defs)
    }
    case 'retroGrid': {
      const horizon = H * 0.64, radius = W * 0.34, g = glowRect(col(2, 0.3), 0.5, 0.64, 1)
      let bands = '', y = horizon - radius, gap = 1
      while (y < horizon) { const h = Math.max(3, radius * 0.13 - gap); bands += `<rect x="0" y="${f(y)}" width="${W}" height="${f(h)}"/>`; y += h + gap; gap += 1.1 }
      let grid = ''
      for (let i = -9; i <= 9; i++) grid += `M${f(W / 2 + i * W * 0.035)} ${f(horizon)}L${f(W / 2 + i * W * 0.28)} ${H}`
      for (let i = 0; i <= 10; i++) { const l = horizon + (H - horizon) * Math.pow(i / 10, 2); grid += `M0 ${f(l)}L${W} ${f(l)}` }
      return svg(`${g.el}<g clip-path="url(#cut)"><circle cx="${W / 2}" cy="${f(horizon)}" r="${f(radius)}" fill="url(#sun)"/></g><rect x="0" y="${f(horizon)}" width="${W}" height="${f(H - horizon)}" fill="rgba(0,0,0,.45)"/><path d="${grid}" fill="none" stroke="${col(1, 0.5)}" stroke-width="1"/>`,
        `${g.defs}<clipPath id="cut">${bands}</clipPath><linearGradient id="sun" gradientUnits="userSpaceOnUse" x1="0" y1="${f(horizon - radius)}" x2="0" y2="${f(horizon)}"><stop offset="0" stop-color="${col(0, 0.45)}"/><stop offset="1" stop-color="${col(1, 0.35)}"/></linearGradient>`)
    }
    case 'vinylRings': {
      const cx = W * 0.95, cy = H * 0.24, g1 = glowRect(col(0, 0.3), 0.95, 0.24, 1), g2 = glowRect(col(1, 0.2), 0.1, 0.85, 0.9)
      let rings = '', radius = W * 0.12, i = 0
      while (radius < Math.max(W, H) * 1.15) { const strong = i % 6 === 0; rings += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(radius)}" fill="none" stroke="rgba(255,255,255,${strong ? 0.16 : 0.06})" stroke-width="${strong ? 1.4 : 0.8}"/>`; radius += Math.max(4, W * 0.022); i++ }
      return svg(g1.el + g2.el + rings + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(W * 0.1)}" fill="${col(0, 0.55)}"/>`, g1.defs + g2.defs)
    }
    case 'constellation': {
      const g1 = glowRect(col(1, 0.4), 0.2, 0.15, 1), g2 = glowRect(col(0, 0.14), 0.9, 0.75, 0.9), r = scatter(23)
      const columns = 5, rows = Math.max(1, Math.floor(H / (W / columns))), stars: [number, number][] = []
      for (let row = 0; row < rows; row++) for (let cl = 0; cl < columns; cl++) stars.push([(cl + r()) * W / columns, (row + r()) * H / rows])
      const reach = W / columns * 1.25; let lines = '', dots = '', defs = ''
      stars.forEach((a, i) => { for (const b of stars.slice(i + 1)) if (Math.hypot(a[0] - b[0], a[1] - b[1]) < reach) lines += `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}` })
      stars.forEach(([x, y], i) => { const rad = 0.8 + r() * 1.6; defs += radial('s' + i, x, y, rad * 3.5, col(0, 0.45)); dots += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad * 3.5)}" fill="url(#s${i})"/><circle cx="${f(x)}" cy="${f(y)}" r="${rad.toFixed(2)}" fill="rgba(255,255,255,.85)"/>` })
      return svg(`${g1.el}${g2.el}<path d="${lines}" fill="none" stroke="${col(0, 0.17)}" stroke-width=".8"/>${dots}`, g1.defs + g2.defs + defs)
    }
    case 'sakura': {
      const g1 = glowRect(col(2, 0.75), 0.85, 0.1, 1.1), g2 = glowRect(col(1, 0.2), 0.1, 0.9, 0.8), r = scatter(41); let petals = ''
      for (let i = 0; i < 34; i++) {
        const x = r() * W, y = r() * H, L0 = Math.min(W, 520) * (0.025 + r() * 0.045), rot = r() * 360, al = 0.22 + r() * 0.45
        const d = `M0 ${f(L0)}C${f(-L0)} ${f(L0 * 0.4)} ${f(-L0 * 0.8)} ${f(-L0 * 0.8)} ${f(-L0 * 0.2)} ${f(-L0)}L0 ${f(-L0 * 0.7)}L${f(L0 * 0.2)} ${f(-L0)}C${f(L0 * 0.8)} ${f(-L0 * 0.8)} ${f(L0)} ${f(L0 * 0.4)} 0 ${f(L0)}Z`
        petals += `<path transform="translate(${f(x)} ${f(y)}) rotate(${rot.toFixed(0)})" d="${d}" fill="${col(i % 2, al)}"/>`
      }
      return svg(g1.el + g2.el + petals, g1.defs + g2.defs)
    }
    case 'honeycomb': {
      const g = glowRect(col(1, 0.6), 0.85, 0.15, 1.1), radius = W / 11, step = radius * Math.sqrt(3), r = scatter(5)
      let lit = '', lines = '', row = 0
      for (let y = 0; y < H + radius; y += radius * 1.5, row++) for (let x = row % 2 === 0 ? 0 : step / 2; x < W + radius; x += step) {
        let d = ''; for (let k = 0; k < 6; k++) { const a = k / 6 * 2 * Math.PI + Math.PI / 6; d += (k ? 'L' : 'M') + f(x + Math.cos(a) * (radius - 2)) + ' ' + f(y + Math.sin(a) * (radius - 2)) }
        d += 'Z'; if (r() > 0.9) lit += d; lines += d
      }
      return svg(`${g.el}<path d="${lit}" fill="${col(0, 0.16)}"/><path d="${lines}" fill="none" stroke="${col(0, 0.17)}" stroke-width="1"/>`, g.defs)
    }
    case 'rain': {
      const g = glowRect(col(1, 0.9), 0.3, 0.1, 1.2), r = scatter(31); let defs = g.defs, els = g.el
      const n = Math.min(150, Math.floor(W * H / 2200))
      for (let i = 0; i < n; i++) {
        const x = r() * W * 1.2, y = r() * H, len = H * (0.02 + r() * 0.07), ex = x - len * 0.22, ey = y + len
        defs += `<linearGradient id="r${i}" gradientUnits="userSpaceOnUse" x1="${f(x)}" y1="${f(y)}" x2="${f(ex)}" y2="${f(ey)}"><stop offset="0" stop-color="rgba(0,0,0,0)"/><stop offset="1" stop-color="${col(0, 0.25 + r() * 0.45)}"/></linearGradient>`
        els += `<path d="M${f(x)} ${f(y)}L${f(ex)} ${f(ey)}" stroke="url(#r${i})" stroke-width="1.2" stroke-linecap="round" fill="none"/>`
      }
      return svg(els, defs)
    }
    default: {   // midnight, deepPurple, sunset, forest: a deep two-tone fall with one glow high on the right
      const [mid, gl] = [L[0], L[1]]
      return svg(`<rect width="${W}" height="${H}" fill="url(#d)"/><rect width="${W}" height="${H}" fill="url(#e)"/><rect width="${W}" height="${H}" fill="url(#f)"/>`,
        `<linearGradient id="d" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="${H}"><stop offset="0" stop-color="${c(mid)}"/><stop offset=".33" stop-color="${c(base)}"/><stop offset=".66" stop-color="${c(base)}"/><stop offset="1" stop-color="${c(mid, 0.7)}"/></linearGradient>` +
        radial('e', W * 0.88, H * 0.1, W * 1.1, c(gl, 0.55)) + radial('f', W * 0.05, H * 0.82, W * 0.9, c(gl, 0.28)))
    }
  }
}
