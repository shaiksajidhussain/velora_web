// Original cover art, generated as SVG and cached as data URIs, so each cover is decoded once.
import { ARTISTS, type Track, trackById } from './content'

const cache = new Map<string, string>()
const uri = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)

function rand(seed: number) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

function body(tr: Track): string {
  const { bg, accent, wash, ink } = tr.palette
  const r = rand(parseInt(tr.id.slice(1)) * 7919 + 13)
  switch (tr.kind) {
    case 'sun': {
      const lines = Array.from({ length: 9 }, (_, i) => `<rect x="0" y="${340 + i * 26}" width="600" height="${4 + i * 1.6}" fill="${bg}"/>`).join('')
      return `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${wash}"/><stop offset="1" stop-color="${accent}"/></linearGradient></defs>
        <rect width="600" height="600" fill="${bg}"/><circle cx="300" cy="330" r="190" fill="url(#g)"/>${lines}
        <rect y="560" width="600" height="40" fill="${bg}"/>`
    }
    case 'waves': {
      const bands = Array.from({ length: 7 }, (_, i) => {
        const y = 120 + i * 70, a = 18 + r() * 26, ph = r() * 6
        let d = `M0 ${y}`
        for (let x = 0; x <= 600; x += 20) d += ` L${x} ${(y + Math.sin(x / 70 + ph) * a).toFixed(1)}`
        d += ' L600 600 L0 600Z'
        return `<path d="${d}" fill="${i % 2 ? accent : wash}" opacity="${0.35 + i * 0.09}"/>`
      }).join('')
      return `<rect width="600" height="600" fill="${bg}"/>${bands}<circle cx="450" cy="110" r="46" fill="${ink}" opacity=".85"/>`
    }
    case 'rings': {
      const rings = Array.from({ length: 11 }, (_, i) => `<circle cx="300" cy="300" r="${270 - i * 24}" fill="none" stroke="${i % 3 === 0 ? accent : wash}" stroke-width="${i % 3 === 0 ? 10 : 3}" opacity="${0.4 + (i % 4) * 0.15}"/>`).join('')
      return `<rect width="600" height="600" fill="${bg}"/>${rings}<circle cx="300" cy="300" r="22" fill="${ink}"/><circle cx="${180 + r() * 240}" cy="${120 + r() * 80}" r="14" fill="${accent}"/>`
    }
    case 'arches': {
      const arches = Array.from({ length: 5 }, (_, i) => {
        const w = 500 - i * 90, x = 300 - w / 2, h = 520 - i * 80
        return `<path d="M${x} 600 L${x} ${600 - h + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w} ${600 - h + w / 2} L${x + w} 600Z" fill="${[accent, wash, bg, accent, ink][i]}" opacity="${i === 2 ? 1 : 0.92}"/>`
      }).join('')
      return `<rect width="600" height="600" fill="${bg}"/>${arches}`
    }
    case 'stripes': {
      const s = Array.from({ length: 14 }, (_, i) => `<rect x="${-300 + i * 70}" y="-100" width="${18 + (i % 3) * 14}" height="900" fill="${i % 2 ? accent : wash}" transform="rotate(28 300 300)" opacity="${0.55 + (i % 3) * 0.15}"/>`).join('')
      return `<rect width="600" height="600" fill="${bg}"/>${s}<rect x="70" y="420" width="460" height="110" fill="${bg}"/><text x="90" y="495" font-family="Helvetica, Arial" font-weight="800" font-size="64" fill="${ink}" letter-spacing="-2">${tr.album.toUpperCase().slice(0, 13)}</text>`
    }
    case 'orb':
      return `<defs><radialGradient id="o" cx=".4" cy=".38" r=".6"><stop offset="0" stop-color="${ink}"/><stop offset=".25" stop-color="${accent}"/><stop offset=".7" stop-color="${wash}"/><stop offset="1" stop-color="${bg}" stop-opacity="0"/></radialGradient>
        <filter id="b"><feGaussianBlur stdDeviation="18"/></filter></defs><rect width="600" height="600" fill="${bg}"/>
        <circle cx="300" cy="290" r="230" fill="url(#o)" filter="url(#b)"/><circle cx="300" cy="290" r="150" fill="none" stroke="${ink}" stroke-opacity=".35" stroke-width="2"/>`
    case 'grid': {
      const cells = Array.from({ length: 36 }, (_, i) => {
        const x = (i % 6) * 100, y = Math.floor(i / 6) * 100, k = r()
        if (k < 0.18) return `<circle cx="${x + 50}" cy="${y + 50}" r="38" fill="${accent}"/>`
        if (k < 0.32) return `<rect x="${x + 12}" y="${y + 12}" width="76" height="76" fill="${wash}"/>`
        if (k < 0.42) return `<path d="M${x} ${y + 100} L${x + 100} ${y} L${x + 100} ${y + 100}Z" fill="${ink}" opacity=".85"/>`
        return ''
      }).join('')
      return `<rect width="600" height="600" fill="${bg}"/>${cells}`
    }
    case 'bloom': {
      const petals = Array.from({ length: 12 }, (_, i) => `<ellipse cx="300" cy="190" rx="52" ry="125" fill="${i % 2 ? accent : wash}" opacity=".8" transform="rotate(${i * 30} 300 300)"/>`).join('')
      return `<rect width="600" height="600" fill="${bg}"/>${petals}<circle cx="300" cy="300" r="56" fill="${ink}"/>`
    }
    case 'blocks':
      return `<rect width="600" height="600" fill="${bg}"/><rect x="40" y="40" width="330" height="330" fill="${accent}"/>
        <rect x="300" y="250" width="260" height="310" fill="${wash}"/><circle cx="205" cy="460" r="100" fill="none" stroke="${ink}" stroke-width="16"/>
        <text x="60" y="140" font-family="Helvetica, Arial" font-weight="900" font-size="92" fill="${bg}" letter-spacing="-4">NEON</text>`
    case 'type':
      return `<rect width="600" height="600" fill="${bg}"/><circle cx="430" cy="170" r="120" fill="${wash}"/>
        <text x="36" y="330" font-family="Georgia, serif" font-style="italic" font-size="150" fill="${accent}" letter-spacing="-6">City</text>
        <text x="36" y="470" font-family="Georgia, serif" font-size="120" fill="${ink}" letter-spacing="-4">of Bells</text>
        <rect x="36" y="520" width="200" height="8" fill="${accent}"/>`
  }
}

/** A cover: 600×600 SVG. `label` adds a mix caption band (Daily Mix 1 …). */
export function cover(trackId: string, label?: string): string {
  const key = trackId + '|' + (label ?? '')
  const hit = cache.get(key)
  if (hit) return hit
  const tr = trackById(trackId)
  const band = label
    ? `<rect y="430" width="600" height="170" fill="${tr.palette.bg}" opacity=".88"/><text x="40" y="530" font-family="Helvetica, Arial" font-weight="800" font-size="70" fill="${tr.palette.ink}" letter-spacing="-2">${label}</text><rect x="40" y="552" width="70" height="10" fill="${tr.palette.accent}"/>`
    : ''
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">${body(tr)}${band}</svg>`
  const out = uri(svg)
  cache.set(key, out)
  return out
}

/** An abstract portrait: a figure in light, in the artist's hue. */
export function portrait(artistId: string): string {
  const key = 'artist|' + artistId
  const hit = cache.get(key)
  if (hit) return hit
  const a = ARTISTS.find((x) => x.id === artistId) ?? ARTISTS[0]
  const h = a.hue
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs>
    <radialGradient id="l" cx=".7" cy=".25" r=".9"><stop offset="0" stop-color="hsl(${h},85%,72%)"/><stop offset=".55" stop-color="hsl(${h + 20},55%,34%)"/><stop offset="1" stop-color="hsl(${h + 40},50%,12%)"/></radialGradient>
    <linearGradient id="s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},30%,18%)"/><stop offset="1" stop-color="hsl(${h},40%,6%)"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#l)"/>
    <ellipse cx="200" cy="168" rx="70" ry="84" fill="url(#s)"/>
    <path d="M60 400 C70 300 130 262 200 262 C270 262 330 300 340 400Z" fill="url(#s)"/>
    <ellipse cx="228" cy="140" rx="16" ry="40" fill="hsl(${h},90%,85%)" opacity=".25"/></svg>`
  const out = uri(svg)
  cache.set(key, out)
  return out
}

export const itemArt = (it: { track: string; kind: string; artist?: string; title: string }) =>
  it.kind === 'artist' && it.artist ? portrait(it.artist) : cover(it.track, it.kind === 'mix' ? it.title.replace('Daily Mix', 'Mix') : undefined)
